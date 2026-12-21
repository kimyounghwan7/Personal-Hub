import logging
import threading
import time
from dataclasses import dataclass
from typing import Any, Callable
from urllib.parse import urlparse

import httpx
from jwt import PyJWK
from jwt.exceptions import PyJWTError

logger = logging.getLogger(__name__)

JWKS_CACHE_TTL_SECONDS = 3600.0
JWKS_MIN_REFRESH_INTERVAL_SECONDS = 60.0
JWKS_HTTP_TIMEOUT_SECONDS = 3.0

EXPECTED_ASYMMETRIC_KEY_TYPES: dict[str, str] = {
    "ES256": "EC",
    "RS256": "RSA",
}


class JwksKeyNotFoundError(Exception):
    """Raised when no matching signing key exists for the requested kid and algorithm."""


class JwksUnavailableError(Exception):
    """Raised when the JWKS endpoint cannot be reached and no cached key set is available."""


@dataclass(frozen=True)
class _ParsedSigningKey:
    kid: str
    kty: str
    alg: str | None
    use: str | None
    crv: str | None
    public_key: Any


@dataclass
class _CachedJwksEntry:
    keys: list[_ParsedSigningKey]
    expires_at: float


def _validate_jwks_url(jwks_url: str) -> None:
    parsed = urlparse(jwks_url)
    if parsed.scheme == "https" and parsed.hostname:
        return
    if parsed.scheme == "http" and parsed.hostname in {"127.0.0.1", "localhost"}:
        return
    raise JwksUnavailableError("Unsupported JWKS URL scheme.")


def default_fetch_jwks(jwks_url: str, timeout_seconds: float) -> dict[str, Any]:
    _validate_jwks_url(jwks_url)
    try:
        response = httpx.get(jwks_url, timeout=timeout_seconds)
    except httpx.HTTPError as http_error:
        raise JwksUnavailableError("Failed to connect to JWKS endpoint.") from http_error

    if response.status_code != 200:
        raise JwksUnavailableError(f"JWKS endpoint returned HTTP {response.status_code}.")

    try:
        payload = response.json()
    except ValueError as decode_error:
        raise JwksUnavailableError("JWKS endpoint returned invalid JSON.") from decode_error

    if not isinstance(payload, dict) or not isinstance(payload.get("keys"), list):
        raise JwksUnavailableError("JWKS payload is missing keys list.")
    return payload


def _parse_single_jwk(raw_item: object) -> _ParsedSigningKey | None:
    if not isinstance(raw_item, dict):
        return None
    raw_kid = raw_item.get("kid")
    raw_kty = raw_item.get("kty")
    if not isinstance(raw_kid, str) or not raw_kid or not isinstance(raw_kty, str) or not raw_kty:
        return None

    raw_use = raw_item.get("use")
    use_value = raw_use if isinstance(raw_use, str) else None
    if use_value not in ("sig", None):
        return None

    try:
        parsed_jwk = PyJWK.from_dict(raw_item)
    except (PyJWTError, ValueError, KeyError, TypeError):
        return None

    raw_alg = raw_item.get("alg")
    raw_crv = raw_item.get("crv")
    return _ParsedSigningKey(
        kid=raw_kid,
        kty=raw_kty,
        alg=raw_alg if isinstance(raw_alg, str) else None,
        use=use_value,
        crv=raw_crv if isinstance(raw_crv, str) else None,
        public_key=parsed_jwk.key,
    )


def _find_matching_signing_key(
    keys: list[_ParsedSigningKey],
    kid: str,
    alg: str,
    expected_key_type: str,
) -> Any | None:
    for entry in keys:
        curve_matches = alg != "ES256" or entry.crv in ("P-256", None)
        if entry.kid == kid and entry.kty == expected_key_type and entry.alg in (alg, None) and curve_matches:
            return entry.public_key
    return None


class JwksKeyStore:
    """Thread-safe in-memory JWKS cache with global 60s refresh cooldown and Last-Known-Good fallback."""

    def __init__(
        self,
        ttl_seconds: float = JWKS_CACHE_TTL_SECONDS,
        min_refresh_interval_seconds: float = JWKS_MIN_REFRESH_INTERVAL_SECONDS,
        timeout_seconds: float = JWKS_HTTP_TIMEOUT_SECONDS,
        clock: Callable[[], float] = time.monotonic,
        fetcher: Callable[[str, float], dict[str, Any]] = default_fetch_jwks,
    ) -> None:
        self._ttl_seconds = ttl_seconds
        self._min_refresh_interval_seconds = min_refresh_interval_seconds
        self._timeout_seconds = timeout_seconds
        self._clock = clock
        self._fetcher = fetcher
        self._lock = threading.Lock()
        self._entries: dict[str, _CachedJwksEntry] = {}
        self._last_attempt_at: dict[str, float] = {}

    def clear(self) -> None:
        with self._lock:
            self._entries.clear()
            self._last_attempt_at.clear()

    def _can_attempt_refresh(self, jwks_url: str, now: float) -> bool:
        previous_attempt = self._last_attempt_at.get(jwks_url)
        if previous_attempt is None:
            return True
        return (now - previous_attempt) >= self._min_refresh_interval_seconds

    def _fetch_parsed_keys(self, jwks_url: str) -> list[_ParsedSigningKey]:
        raw_payload = self._fetcher(jwks_url, self._timeout_seconds)
        raw_keys = raw_payload.get("keys")
        if not isinstance(raw_keys, list):
            raise JwksUnavailableError("JWKS payload keys must be a list.")

        parsed_keys = [
            parsed_item for raw_item in raw_keys if (parsed_item := _parse_single_jwk(raw_item)) is not None
        ]
        if raw_keys and not parsed_keys:
            raise JwksUnavailableError("JWKS contained keys but none could be parsed.")
        return parsed_keys

    def _refresh_entry_locked(self, jwks_url: str, now: float) -> _CachedJwksEntry:
        self._last_attempt_at[jwks_url] = now
        existing_entry = self._entries.get(jwks_url)
        try:
            parsed_keys = self._fetch_parsed_keys(jwks_url)
        except JwksUnavailableError:
            if existing_entry is None:
                raise
            logger.warning("[AUTH] JWKS refresh failed; continuing with last-known-good key set.")
            return existing_entry

        ttl_window = self._ttl_seconds if parsed_keys else self._min_refresh_interval_seconds
        updated_entry = _CachedJwksEntry(
            keys=parsed_keys,
            expires_at=now + ttl_window,
        )
        self._entries[jwks_url] = updated_entry
        return updated_entry

    def get_signing_key(self, jwks_url: str, kid: str, alg: str) -> Any:
        expected_key_type = EXPECTED_ASYMMETRIC_KEY_TYPES.get(alg)
        if not expected_key_type or not kid:
            raise JwksKeyNotFoundError("Unsupported asymmetric algorithm or empty kid.")

        with self._lock:
            now = self._clock()
            entry = self._entries.get(jwks_url)
            just_refreshed = False

            if entry is None:
                if not self._can_attempt_refresh(jwks_url, now):
                    raise JwksUnavailableError("JWKS endpoint is in failure cooldown.")
                entry = self._refresh_entry_locked(jwks_url, now)
                just_refreshed = True
            elif now >= entry.expires_at and self._can_attempt_refresh(jwks_url, now):
                entry = self._refresh_entry_locked(jwks_url, now)
                just_refreshed = True

            matched_key = _find_matching_signing_key(entry.keys, kid, alg, expected_key_type)
            if matched_key is not None:
                return matched_key

            if not just_refreshed and self._can_attempt_refresh(jwks_url, now):
                entry = self._refresh_entry_locked(jwks_url, now)
                matched_key = _find_matching_signing_key(entry.keys, kid, alg, expected_key_type)
                if matched_key is not None:
                    return matched_key

        raise JwksKeyNotFoundError("Signing key not found in JWKS.")


jwks_key_store = JwksKeyStore()
