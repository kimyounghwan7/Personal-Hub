import json
from datetime import datetime, timedelta, timezone
from typing import Any
from unittest.mock import MagicMock

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import HTTPException
from jwt.algorithms import ECAlgorithm

from app.core import security
from app.core.jwks import JwksKeyStore, JwksUnavailableError
from app.models.profile import Profile


def _build_authorization_header(secret: str, payload: dict[str, Any] | None = None) -> str:
    token_payload = payload or {
        "sub": "user-1",
        "email": "user@example.com",
        "aud": "authenticated",
        "iss": "https://example.supabase.co/auth/v1",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
    }
    token = jwt.encode(token_payload, secret, algorithm="HS256")
    return f"Bearer {token}"


def _generate_es256_keypair_and_jwk(kid: str) -> tuple[ec.EllipticCurvePrivateKey, dict[str, Any]]:
    private_key = ec.generate_private_key(ec.SECP256R1())
    jwk_dict = json.loads(ECAlgorithm.to_jwk(private_key.public_key()))
    jwk_dict["kid"] = kid
    jwk_dict["use"] = "sig"
    jwk_dict["alg"] = "ES256"
    return private_key, jwk_dict


def _encode_es256_bearer(
    private_key: ec.EllipticCurvePrivateKey,
    kid: str,
    payload: dict[str, Any] | None = None,
) -> str:
    token_payload = payload or {
        "sub": "es256-user-1",
        "email": "es256@example.com",
        "aud": "authenticated",
        "iss": "https://example.supabase.co/auth/v1",
        "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        "app_metadata": {"provider": "google"},
    }
    token = jwt.encode(token_payload, private_key, algorithm="ES256", headers={"kid": kid})
    return f"Bearer {token}"


def test_get_current_user_id_rejects_invalid_signature_without_fallback(monkeypatch):
    mock_db = MagicMock()
    mock_db.query.return_value.filter.return_value.first.return_value = MagicMock(is_approved=True)

    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", "a" * 32)
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)
    fallback_client = MagicMock()
    monkeypatch.setattr(security, "supabase", fallback_client)

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_authenticated_profile(_build_authorization_header("wrong-secret"), mock_db)

    assert excinfo.value.status_code == 401
    assert excinfo.value.detail == "Could not validate credentials"
    fallback_client.auth.get_user.assert_not_called()


def test_get_current_user_id_uses_fallback_only_when_enabled(monkeypatch):
    mock_db = MagicMock()
    mock_db.query.return_value.filter.return_value.first.return_value = Profile(
        id="fallback-user",
        email="fallback@example.com",
        role="user",
        is_approved=True,
    )

    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", "expected-secret")
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "development")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", True)

    fallback_client = MagicMock()
    fallback_client.auth.get_user.return_value = MagicMock(
        user=MagicMock(id="fallback-user", email="fallback@example.com")
    )
    monkeypatch.setattr(security, "supabase", fallback_client)

    profile = security.get_current_authenticated_profile(_build_authorization_header("wrong-secret"), mock_db)

    assert profile.id == "fallback-user"
    fallback_client.auth.get_user.assert_called_once()


def test_get_current_authenticated_profile_only_bootstraps_missing_profile(monkeypatch):
    mock_db = MagicMock()
    existing_profile = Profile(
        id="user-1",
        email="stale@example.com",
        role="user",
        is_approved=False,
        provider="email",
    )
    mock_db.query.return_value.filter.return_value.first.return_value = existing_profile
    valid_secret = "expected-production-secret-1234567890"

    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", valid_secret)
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)
    monkeypatch.setattr(security.settings, "ADMIN_EMAIL", "admin@example.com")

    profile = security.get_current_authenticated_profile(
        security.get_current_authenticated_user(
            _build_authorization_header(
                valid_secret,
                {
                    "sub": "user-1",
                    "email": "fresh@example.com",
                    "aud": "authenticated",
                    "iss": "https://example.supabase.co/auth/v1",
                    "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
                    "app_metadata": {"provider": "google"},
                },
            )
        ),
        mock_db,
    )

    assert profile is existing_profile
    assert profile.email == "stale@example.com"
    assert profile.provider == "email"


def test_get_current_authenticated_user_extracts_provider(monkeypatch):
    valid_secret = "expected-production-secret-1234567890"
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", valid_secret)
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    authenticated_user = security.get_current_authenticated_user(
        _build_authorization_header(
            valid_secret,
            {
                "sub": "user-9",
                "email": "user9@example.com",
                "aud": "authenticated",
                "iss": "https://example.supabase.co/auth/v1",
                "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
                "app_metadata": {"provider": "google"},
            },
        )
    )

    assert authenticated_user.user_id == "user-9"
    assert authenticated_user.provider == "google"


def test_get_current_user_id_rejects_non_bearer_authorization(monkeypatch):
    mock_db = MagicMock()
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", "expected-production-secret-1234567890")
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_authenticated_profile("Token invalid", mock_db)

    assert excinfo.value.status_code == 401
    assert excinfo.value.detail == "Could not validate credentials"


def test_get_current_user_id_rejects_fallback_outside_development(monkeypatch):
    mock_db = MagicMock()

    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", "expected-production-secret-1234567890")
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", True)

    fallback_client = MagicMock()
    monkeypatch.setattr(security, "supabase", fallback_client)

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_authenticated_profile(_build_authorization_header("wrong-secret"), mock_db)

    assert excinfo.value.status_code == 401
    assert excinfo.value.detail == "Could not validate credentials"
    fallback_client.auth.get_user.assert_not_called()


def test_get_current_user_id_rejects_unapproved_profile():
    profile = Profile(id="user-1", email="user@example.com", role="user", is_approved=False)

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_user_id(profile)

    assert excinfo.value.status_code == 403
    assert excinfo.value.detail == "Waiting for admin approval"


def test_get_current_user_id_returns_approved_profile_id():
    profile = Profile(id="user-2", email="user2@example.com", role="user", is_approved=True)

    user_id = security.get_current_user_id(profile)

    assert user_id == "user-2"


def test_get_current_admin_profile_rejects_non_admin():
    profile = Profile(id="user-2", email="user2@example.com", role="user", is_approved=True)

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_admin_profile(profile)

    assert excinfo.value.status_code == 403
    assert excinfo.value.detail == "Not enough permissions"


def test_get_current_user_id_rejects_wrong_audience(monkeypatch):
    mock_db = MagicMock()
    valid_secret = "expected-production-secret-1234567890"

    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", valid_secret)
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_authenticated_profile(
            _build_authorization_header(
                valid_secret,
                {
                    "sub": "user-1",
                    "email": "user@example.com",
                    "aud": "wrong",
                    "iss": "https://example.supabase.co/auth/v1",
                    "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
                },
            ),
            mock_db,
        )

    assert excinfo.value.status_code == 401


def test_get_current_user_id_rejects_wrong_issuer(monkeypatch):
    mock_db = MagicMock()
    valid_secret = "expected-production-secret-1234567890"

    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", valid_secret)
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_authenticated_profile(
            _build_authorization_header(
                valid_secret,
                {
                    "sub": "user-1",
                    "email": "user@example.com",
                    "aud": "authenticated",
                    "iss": "https://wrong.supabase.co/auth/v1",
                    "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
                },
            ),
            mock_db,
        )

    assert excinfo.value.status_code == 401


def test_get_current_user_id_rejects_missing_exp(monkeypatch):
    mock_db = MagicMock()
    valid_secret = "expected-production-secret-1234567890"

    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", valid_secret)
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_authenticated_profile(
            _build_authorization_header(
                valid_secret,
                {
                    "sub": "user-1",
                    "email": "user@example.com",
                    "aud": "authenticated",
                    "iss": "https://example.supabase.co/auth/v1",
                },
            ),
            mock_db,
        )

    assert excinfo.value.status_code == 401


def test_es256_jwt_verifies_locally_via_jwks_even_with_empty_hs256_secret(monkeypatch):
    private_key, public_jwk = _generate_es256_keypair_and_jwk("ec-key-live")
    other_private_key, _ = _generate_es256_keypair_and_jwk("ec-key-attacker")
    fetch_calls = 0

    def fake_fetcher(_url: str, _timeout: float) -> dict[str, Any]:
        nonlocal fetch_calls
        fetch_calls += 1
        return {"keys": [public_jwk]}

    store = JwksKeyStore(ttl_seconds=3600.0, min_refresh_interval_seconds=60.0, fetcher=fake_fetcher)
    monkeypatch.setattr(security, "jwks_key_store", store)
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", "")
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    user_first = security.get_current_authenticated_user(_encode_es256_bearer(private_key, "ec-key-live"))
    user_second = security.get_current_authenticated_user(_encode_es256_bearer(private_key, "ec-key-live"))

    assert user_first.user_id == "es256-user-1"
    assert user_first.email == "es256@example.com"
    assert user_first.provider == "google"
    assert user_second.user_id == "es256-user-1"
    assert fetch_calls == 1

    with pytest.raises(HTTPException) as excinfo:
        security.get_current_authenticated_user(_encode_es256_bearer(other_private_key, "ec-key-live"))
    assert excinfo.value.status_code == 401


def test_jwks_store_enforces_unknown_kid_refresh_cooldown_and_supports_rotation(monkeypatch):
    key_v1, jwk_v1 = _generate_es256_keypair_and_jwk("kid-v1")
    key_v2, jwk_v2 = _generate_es256_keypair_and_jwk("kid-v2")
    now_value = 1000.0
    active_keys = [jwk_v1]
    fetch_calls = 0

    def fake_clock() -> float:
        return now_value

    def fake_fetcher(_url: str, _timeout: float) -> dict[str, Any]:
        nonlocal fetch_calls
        fetch_calls += 1
        return {"keys": list(active_keys)}

    store = JwksKeyStore(
        ttl_seconds=3600.0,
        min_refresh_interval_seconds=60.0,
        clock=fake_clock,
        fetcher=fake_fetcher,
    )
    monkeypatch.setattr(security, "jwks_key_store", store)
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", "")
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    assert security.get_current_authenticated_user(_encode_es256_bearer(key_v1, "kid-v1")).user_id == (
        "es256-user-1"
    )
    assert fetch_calls == 1

    now_value += 10.0
    for index in range(5):
        with pytest.raises(HTTPException) as excinfo:
            security.get_current_authenticated_user(_encode_es256_bearer(key_v2, f"forged-kid-{index}"))
        assert excinfo.value.status_code == 401
    assert fetch_calls == 1

    active_keys = [jwk_v1, jwk_v2]
    now_value += 61.0
    rotated_user = security.get_current_authenticated_user(_encode_es256_bearer(key_v2, "kid-v2"))
    assert rotated_user.user_id == "es256-user-1"
    assert fetch_calls == 2


def test_jwks_store_returns_503_on_cold_failure_and_keeps_last_known_good_on_transient_failure(
    monkeypatch,
):
    private_key, public_jwk = _generate_es256_keypair_and_jwk("kid-lkg")
    now_value = 500.0
    should_fail = True

    def fake_clock() -> float:
        return now_value

    def flaky_fetcher(_url: str, _timeout: float) -> dict[str, Any]:
        if should_fail:
            raise JwksUnavailableError("Upstream timeout")
        return {"keys": [public_jwk]}

    store = JwksKeyStore(
        ttl_seconds=120.0,
        min_refresh_interval_seconds=10.0,
        clock=fake_clock,
        fetcher=flaky_fetcher,
    )
    monkeypatch.setattr(security, "jwks_key_store", store)
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", "")
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    with pytest.raises(HTTPException) as cold_exc:
        security.get_current_authenticated_user(_encode_es256_bearer(private_key, "kid-lkg"))
    assert cold_exc.value.status_code == 503

    should_fail = False
    now_value += 11.0
    assert security.get_current_authenticated_user(_encode_es256_bearer(private_key, "kid-lkg")).user_id == (
        "es256-user-1"
    )

    should_fail = True
    now_value += 200.0
    survived = security.get_current_authenticated_user(_encode_es256_bearer(private_key, "kid-lkg"))
    assert survived.user_id == "es256-user-1"


def test_jwks_store_enforces_cooldown_on_cold_outage_empty_keys_and_ttl_expired_outage(monkeypatch):
    private_key, public_jwk = _generate_es256_keypair_and_jwk("kid-cooldown")
    now_value = 1000.0
    fetch_calls = 0
    mode = "cold_fail"

    def fake_clock() -> float:
        return now_value

    def controlled_fetcher(_url: str, _timeout: float) -> dict[str, Any]:
        nonlocal fetch_calls
        fetch_calls += 1
        if mode in {"cold_fail", "ttl_fail"}:
            raise JwksUnavailableError("Simulated JWKS outage")
        if mode == "empty_keys":
            return {"keys": []}
        return {"keys": [public_jwk]}

    store = JwksKeyStore(
        ttl_seconds=120.0,
        min_refresh_interval_seconds=60.0,
        clock=fake_clock,
        fetcher=controlled_fetcher,
    )
    monkeypatch.setattr(security, "jwks_key_store", store)
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_SECRET", "")
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    for _ in range(4):
        with pytest.raises(HTTPException) as cold_exc:
            security.get_current_authenticated_user(_encode_es256_bearer(private_key, "kid-cooldown"))
        assert cold_exc.value.status_code == 503
    assert fetch_calls == 1

    now_value += 61.0
    mode = "empty_keys"
    for _ in range(4):
        with pytest.raises(HTTPException) as empty_exc:
            security.get_current_authenticated_user(_encode_es256_bearer(private_key, "kid-cooldown"))
        assert empty_exc.value.status_code == 401
    assert fetch_calls == 2

    now_value += 61.0
    mode = "ok"
    verified_user = security.get_current_authenticated_user(_encode_es256_bearer(private_key, "kid-cooldown"))
    assert verified_user.user_id == "es256-user-1"
    assert fetch_calls == 3

    now_value += 200.0
    mode = "ttl_fail"
    for _ in range(5):
        user = security.get_current_authenticated_user(_encode_es256_bearer(private_key, "kid-cooldown"))
        assert user.user_id == "es256-user-1"
    assert fetch_calls == 4


def test_rejects_alg_none_and_hs256_placeholder_forgery(monkeypatch):
    monkeypatch.setattr(
        security.settings,
        "SUPABASE_JWT_SECRET",
        "your-jwt-secret-from-supabase-dashboard",
    )
    monkeypatch.setattr(security.settings, "SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setattr(security.settings, "SUPABASE_JWT_AUDIENCE", "authenticated")
    monkeypatch.setattr(security.settings, "ENVIRONMENT", "local")
    monkeypatch.setattr(security.settings, "ALLOW_SUPABASE_AUTH_FALLBACK", False)

    forged_placeholder_header = _build_authorization_header("your-jwt-secret-from-supabase-dashboard")
    with pytest.raises(HTTPException) as placeholder_exc:
        security.get_current_authenticated_user(forged_placeholder_header)
    assert placeholder_exc.value.status_code == 401

    unsigned_token = jwt.encode(
        {
            "sub": "attacker",
            "email": "attacker@example.com",
            "aud": "authenticated",
            "iss": "https://example.supabase.co/auth/v1",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        "",
        algorithm="none",
    )
    with pytest.raises(HTTPException) as none_exc:
        security.get_current_authenticated_user(f"Bearer {unsigned_token}")
    assert none_exc.value.status_code == 401
