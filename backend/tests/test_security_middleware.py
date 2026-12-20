from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.rate_limit import SlidingWindowRateLimiter, extract_client_ip
from app.main import build_allowed_origins, create_app


def _make_settings(**overrides: object) -> Settings:
    defaults: dict[str, object] = {
        "ENVIRONMENT": "production",
        "SUPABASE_URL": "https://example.supabase.co",
        "SUPABASE_KEY": "service-role-key",
        "SUPABASE_JWT_SECRET": "a-very-strong-production-jwt-secret-value-123456",
        "ALLOW_SUPABASE_AUTH_FALLBACK": False,
        "DATABASE_URL": "postgresql://user:pass@localhost:5432/db",
        "FRONTEND_URL": "https://hub.example.com",
        "MAX_REQUEST_BODY_BYTES": 2048,
        "RATE_LIMIT_REQUESTS_PER_MINUTE": 3,
    }
    defaults.update(overrides)
    return Settings(**defaults)


def test_build_allowed_origins_excludes_localhost_in_production():
    prod_settings = _make_settings(ENVIRONMENT="production")
    origins = build_allowed_origins(prod_settings)

    assert origins == ["https://hub.example.com"]


def test_build_allowed_origins_includes_localhost_in_local_env():
    local_settings = _make_settings(
        ENVIRONMENT="local",
        SUPABASE_JWT_SECRET="dummy_secret_for_local_dev",
    )
    origins = build_allowed_origins(local_settings)

    assert "https://hub.example.com" in origins
    assert "http://localhost:3000" in origins
    assert "http://127.0.0.1:3000" in origins


def test_production_app_disables_openapi_docs():
    prod_app = create_app(_make_settings(ENVIRONMENT="production"))
    client = TestClient(prod_app)

    assert client.get("/docs").status_code == 404
    assert client.get("/redoc").status_code == 404
    assert client.get("/openapi.json").status_code == 404


def test_request_guard_blocks_oversized_payload_and_rate_limit():
    guarded_app = create_app(
        _make_settings(
            ENVIRONMENT="production",
            MAX_REQUEST_BODY_BYTES=1024,
            RATE_LIMIT_REQUESTS_PER_MINUTE=2,
        )
    )
    client = TestClient(guarded_app)

    oversized_response = client.post(
        "/api/v1/todos/",
        content=b"x" * 2048,
        headers={"Content-Type": "application/json"},
    )
    assert oversized_response.status_code == 413

    first_response = client.get("/api/v1/todos/")
    second_response = client.get("/api/v1/todos/")
    third_response = client.get("/api/v1/todos/")

    assert first_response.status_code == 401
    assert second_response.status_code == 401
    assert third_response.status_code == 429


def test_sliding_window_rate_limiter_resets_after_window():
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=60.0)

    assert limiter.allow("10.0.0.1", now=100.0) is True
    assert limiter.allow("10.0.0.1", now=110.0) is True
    assert limiter.allow("10.0.0.1", now=120.0) is False
    assert limiter.allow("10.0.0.1", now=161.0) is True


def test_sliding_window_rate_limiter_caps_active_client_memory():
    limiter = SlidingWindowRateLimiter(max_requests=2, window_seconds=60.0, max_tracked_clients=3)
    for index in range(10):
        assert limiter.allow(f"10.0.0.{index}", now=100.0) is True
    assert len(limiter._hits) == 3


def test_extract_client_ip_uses_rightmost_forwarded_hop():
    scope = {
        "headers": [
            (b"cf-connecting-ip", b"198.51.100.99"),
            (b"x-forwarded-for", b"1.2.3.4, 203.0.113.55"),
        ],
        "client": ("127.0.0.1", 12345),
    }
    assert extract_client_ip(scope, trust_cloudflare=False) == "203.0.113.55"
    assert extract_client_ip(scope, trust_cloudflare=True) == "198.51.100.99"
