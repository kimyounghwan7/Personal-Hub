import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_settings_reject_placeholder_jwt_secret_outside_development():
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            SUPABASE_URL="https://example.supabase.co",
            SUPABASE_KEY="service-role-key",
            SUPABASE_JWT_SECRET="dummy_secret_for_local_dev",
            DATABASE_URL="postgresql://user:pass@localhost:5432/db",
        )


def test_settings_allow_real_jwt_secret_outside_development():
    real_secret = "a-very-strong-production-jwt-secret-value-123456"
    settings = Settings(
        ENVIRONMENT="production",
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_KEY="service-role-key",
        SUPABASE_JWT_SECRET=real_secret,
        DATABASE_URL="postgresql://user:pass@localhost:5432/db",
    )

    assert settings.SUPABASE_JWT_SECRET == real_secret


def test_settings_reject_short_jwt_secret_outside_development():
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            SUPABASE_URL="https://example.supabase.co",
            SUPABASE_KEY="service-role-key",
            SUPABASE_JWT_SECRET="too-short-secret",
            DATABASE_URL="postgresql://user:pass@localhost:5432/db",
        )


def test_settings_reject_auth_fallback_outside_development():
    with pytest.raises(ValidationError):
        Settings(
            ENVIRONMENT="production",
            SUPABASE_URL="https://example.supabase.co",
            SUPABASE_KEY="service-role-key",
            SUPABASE_JWT_SECRET="a-very-strong-production-jwt-secret-value-123456",
            ALLOW_SUPABASE_AUTH_FALLBACK=True,
            DATABASE_URL="postgresql://user:pass@localhost:5432/db",
        )


def test_settings_reject_placeholder_jwt_secret_with_default_environment(monkeypatch):
    monkeypatch.delenv("ENVIRONMENT", raising=False)

    with pytest.raises(ValidationError):
        Settings(
            SUPABASE_URL="https://example.supabase.co",
            SUPABASE_KEY="service-role-key",
            SUPABASE_JWT_SECRET="your-jwt-secret-from-supabase-dashboard",
            DATABASE_URL="postgresql://user:pass@localhost:5432/db",
        )


def test_settings_normalize_admin_email_and_match_case_insensitively():
    settings = Settings(
        ENVIRONMENT="development",
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_KEY="service-role-key",
        SUPABASE_JWT_SECRET="dummy_secret_for_local_dev",
        DATABASE_URL="postgresql://user:pass@localhost:5432/db",
        ADMIN_EMAIL=" Admin@Example.com ",
    )

    assert settings.normalized_admin_email == "admin@example.com"
    assert settings.is_admin_email("admin@example.com") is True
    assert settings.is_admin_email(" ADMIN@example.com ") is True
    assert settings.is_admin_email("other@example.com") is False


def test_settings_allow_empty_jwt_secret_for_jwks_only_mode_in_production():
    settings = Settings(
        ENVIRONMENT="production",
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_KEY="service-role-key",
        SUPABASE_JWT_SECRET="",
        DATABASE_URL="postgresql://user:pass@localhost:5432/db",
    )

    assert settings.has_valid_hs256_secret is False


def test_settings_has_valid_hs256_secret_rejects_placeholder_in_local_mode():
    placeholder_settings = Settings(
        ENVIRONMENT="local",
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_KEY="service-role-key",
        SUPABASE_JWT_SECRET="your-jwt-secret-from-supabase-dashboard",
        DATABASE_URL="postgresql://user:pass@localhost:5432/db",
    )
    valid_local_settings = Settings(
        ENVIRONMENT="local",
        SUPABASE_URL="https://example.supabase.co",
        SUPABASE_KEY="service-role-key",
        SUPABASE_JWT_SECRET="local-custom-hs256-secret",
        DATABASE_URL="postgresql://user:pass@localhost:5432/db",
    )

    assert placeholder_settings.has_valid_hs256_secret is False
    assert valid_local_settings.has_valid_hs256_secret is True
