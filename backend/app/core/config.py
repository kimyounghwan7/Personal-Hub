from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_PROD_JWT_SECRET_LENGTH = 32

PLACEHOLDER_JWT_SECRETS = {
    "dummy_secret_for_local_dev",
    "your-jwt-secret-from-supabase-dashboard",
    "replace_me",
    "changeme",
    "your_secret_here",
}


class Settings(BaseSettings):
    PROJECT_NAME: str = "Personal Hub API"
    ENVIRONMENT: str = "production"
    SUPABASE_URL: str
    SUPABASE_KEY: str
    SUPABASE_JWT_SECRET: str = ""
    SUPABASE_JWT_AUDIENCE: str = "authenticated"
    ALLOW_SUPABASE_AUTH_FALLBACK: bool = False
    DATABASE_URL: str
    ADMIN_EMAIL: str = ""
    FRONTEND_URL: str = "http://localhost:3000"
    MAX_REQUEST_BODY_BYTES: int = 65536
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 120
    TRUST_CLOUDFLARE_HEADERS: bool = False

    @property
    def is_local_environment(self) -> bool:
        return self.ENVIRONMENT.strip().lower() in {"development", "local"}

    @property
    def has_valid_hs256_secret(self) -> bool:
        trimmed_secret = self.SUPABASE_JWT_SECRET.strip()
        if not trimmed_secret:
            return False
        if trimmed_secret.casefold() in PLACEHOLDER_JWT_SECRETS:
            return False
        if not self.is_local_environment and len(trimmed_secret) < MIN_PROD_JWT_SECRET_LENGTH:
            return False
        return True

    @property
    def normalized_admin_email(self) -> str:
        return self.ADMIN_EMAIL.strip().casefold()

    def is_admin_email(self, email: str | None) -> bool:
        return bool(
            email and self.normalized_admin_email and email.strip().casefold() == self.normalized_admin_email
        )

    @model_validator(mode="after")
    def validate_auth_security(self) -> "Settings":
        if self.is_local_environment:
            return self

        if self.ALLOW_SUPABASE_AUTH_FALLBACK:
            raise ValueError("ALLOW_SUPABASE_AUTH_FALLBACK must be False outside local development.")

        trimmed_secret = self.SUPABASE_JWT_SECRET.strip()
        if not trimmed_secret:
            return self

        normalized_secret = trimmed_secret.casefold()
        if normalized_secret in PLACEHOLDER_JWT_SECRETS:
            raise ValueError(
                "SUPABASE_JWT_SECRET must be set to a real secret outside local development "
                "or left empty for JWKS-only mode."
            )
        if len(trimmed_secret) < MIN_PROD_JWT_SECRET_LENGTH:
            raise ValueError(
                f"SUPABASE_JWT_SECRET must be at least {MIN_PROD_JWT_SECRET_LENGTH} "
                "characters outside local development."
            )
        return self

    model_config = SettingsConfigDict(
        env_file="../.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
