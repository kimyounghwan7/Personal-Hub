import json
import time
from collections import OrderedDict, deque
from typing import Any, Awaitable, Callable

ASGIReceive = Callable[[], Awaitable[dict[str, Any]]]
ASGISend = Callable[[dict[str, Any]], Awaitable[None]]
ASGIApp = Callable[[dict[str, Any], ASGIReceive, ASGISend], Awaitable[None]]

RATE_LIMIT_WINDOW_SECONDS = 60.0
MAX_TRACKED_CLIENTS = 10000
RATE_LIMIT_EXEMPT_PATHS = {"/", "/health"}
BODYLESS_METHODS = {"GET", "HEAD", "OPTIONS"}


def extract_client_ip(scope: dict[str, Any], *, trust_cloudflare: bool = False) -> str:
    headers = {
        key.decode("latin1").lower(): value.decode("latin1").strip()
        for key, value in scope.get("headers", [])
    }
    if trust_cloudflare:
        cloudflare_ip = headers.get("cf-connecting-ip")
        if cloudflare_ip:
            return cloudflare_ip

    forwarded_for = headers.get("x-forwarded-for")
    if forwarded_for:
        hops = [hop.strip() for hop in forwarded_for.split(",") if hop.strip()]
        if hops:
            return hops[-1]

    client = scope.get("client")
    if isinstance(client, (tuple, list)) and client:
        return str(client[0])
    return "unknown"


async def send_json_error(send: ASGISend, status_code: int, detail: str) -> None:
    body = json.dumps({"detail": detail}).encode("utf-8")
    await send(
        {
            "type": "http.response.start",
            "status": status_code,
            "headers": [
                (b"content-type", b"application/json"),
                (b"content-length", str(len(body)).encode("ascii")),
            ],
        }
    )
    await send({"type": "http.response.body", "body": body, "more_body": False})


class SlidingWindowRateLimiter:
    def __init__(
        self,
        max_requests: int,
        window_seconds: float = RATE_LIMIT_WINDOW_SECONDS,
        max_tracked_clients: int = MAX_TRACKED_CLIENTS,
    ) -> None:
        self.max_requests = max(1, max_requests)
        self.window_seconds = window_seconds
        self.max_tracked_clients = max(1, max_tracked_clients)
        self._hits: OrderedDict[str, deque[float]] = OrderedDict()

    def allow(self, client_key: str, now: float | None = None) -> bool:
        current_time = time.monotonic() if now is None else now
        cutoff = current_time - self.window_seconds

        if client_key not in self._hits and len(self._hits) >= self.max_tracked_clients:
            self._prune_expired(cutoff)
            while len(self._hits) >= self.max_tracked_clients:
                self._hits.popitem(last=False)

        bucket = self._hits.get(client_key)
        if bucket is None:
            bucket = deque()
            self._hits[client_key] = bucket
        else:
            self._hits.move_to_end(client_key)

        while bucket and bucket[0] <= cutoff:
            bucket.popleft()

        if len(bucket) >= self.max_requests:
            return False

        bucket.append(current_time)
        return True

    def _prune_expired(self, cutoff: float) -> None:
        stale_keys = [
            key for key, timestamps in self._hits.items() if not timestamps or timestamps[-1] <= cutoff
        ]
        for stale_key in stale_keys:
            del self._hits[stale_key]


class RequestGuardMiddleware:
    def __init__(
        self,
        app: ASGIApp,
        *,
        max_body_bytes: int,
        requests_per_minute: int,
        trust_cloudflare_headers: bool = False,
    ) -> None:
        self.app = app
        self.max_body_bytes = max(1024, max_body_bytes)
        self.trust_cloudflare_headers = trust_cloudflare_headers
        self.rate_limiter = SlidingWindowRateLimiter(max_requests=requests_per_minute)

    async def __call__(
        self,
        scope: dict[str, Any],
        receive: ASGIReceive,
        send: ASGISend,
    ) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        content_length_error = self._check_content_length_header(scope)
        if content_length_error is not None:
            status_code, detail = content_length_error
            await send_json_error(send, status_code, detail)
            return

        method = str(scope.get("method", "")).upper()
        path = str(scope.get("path", ""))
        if method != "OPTIONS" and path not in RATE_LIMIT_EXEMPT_PATHS:
            client_ip = extract_client_ip(
                scope,
                trust_cloudflare=self.trust_cloudflare_headers,
            )
            if not self.rate_limiter.allow(client_ip):
                await send_json_error(send, 429, "Too many requests")
                return

        if method in BODYLESS_METHODS:
            await self.app(scope, receive, send)
            return

        await self._forward_with_body_limit(scope, receive, send)

    def _check_content_length_header(self, scope: dict[str, Any]) -> tuple[int, str] | None:
        for header_name, header_value in scope.get("headers", []):
            if header_name.lower() == b"content-length":
                try:
                    declared_size = int(header_value.decode("ascii").strip())
                except ValueError:
                    return (400, "Invalid Content-Length header")
                if declared_size > self.max_body_bytes:
                    return (413, "Request payload too large")
        return None

    async def _forward_with_body_limit(
        self,
        scope: dict[str, Any],
        receive: ASGIReceive,
        send: ASGISend,
    ) -> None:
        buffered_chunks: list[bytes] = []
        total_bytes = 0
        more_body = True

        while more_body:
            message = await receive()
            if message.get("type") != "http.request":
                break
            chunk = message.get("body", b"")
            total_bytes += len(chunk)
            if total_bytes > self.max_body_bytes:
                await send_json_error(send, 413, "Request payload too large")
                return
            buffered_chunks.append(chunk)
            more_body = bool(message.get("more_body", False))

        full_body = b"".join(buffered_chunks)
        body_sent = False

        async def replay_receive() -> dict[str, Any]:
            nonlocal body_sent
            if not body_sent:
                body_sent = True
                return {"type": "http.request", "body": full_body, "more_body": False}
            return await receive()

        await self.app(scope, replay_receive, send)
