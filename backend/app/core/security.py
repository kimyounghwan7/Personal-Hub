import logging
import re
from dataclasses import dataclass
from typing import Any

import jwt
from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.jwks import (
    EXPECTED_ASYMMETRIC_KEY_TYPES,
    JwksKeyNotFoundError,
    JwksUnavailableError,
    jwks_key_store,
)
from app.db.database import get_db
from app.db.supabase import supabase
from app.models.profile import Profile
from app.services.auth_service import AuthService

logger = logging.getLogger(__name__)

SAFE_HEADER_LABEL_PATTERN = re.compile(r"[^A-Za-z0-9._:-]")
MAX_KID_LENGTH = 128
REQUIRED_JWT_CLAIMS = ["exp", "sub", "email", "aud", "iss"]


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: str
    email: str
    provider: str = "email"


def _is_dev_fallback_allowed() -> bool:
    return settings.is_local_environment and settings.ALLOW_SUPABASE_AUTH_FALLBACK


def _credentials_exception() -> HTTPException:
    return HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _jwks_unavailable_exception() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail="Authentication key service temporarily unavailable",
    )


def _jwt_issuer() -> str:
    return f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1"


def _jwks_url() -> str:
    return f"{_jwt_issuer()}/.well-known/jwks.json"


def _sanitize_header_label(raw_value: object, max_length: int = 48) -> str:
    if not isinstance(raw_value, str) or not raw_value.strip():
        return "none"
    cleaned = SAFE_HEADER_LABEL_PATTERN.sub("_", raw_value.strip())
    return cleaned[:max_length]


def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization:
        raise _credentials_exception()

    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise _credentials_exception()

    return token.strip()


def _extract_provider(payload: dict[str, Any] | None) -> str:
    app_metadata = (payload or {}).get("app_metadata")
    if isinstance(app_metadata, dict) and app_metadata.get("provider"):
        return str(app_metadata["provider"])
    return "email"


def _parse_token_header(token: str) -> tuple[str, str]:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as header_error:
        logger.warning("[AUTH] JWT rejected: reason=malformed_header error=%s", type(header_error).__name__)
        raise _credentials_exception() from header_error

    raw_alg = header.get("alg")
    raw_kid = header.get("kid")
    alg = raw_alg.strip() if isinstance(raw_alg, str) else ""
    kid = raw_kid.strip() if isinstance(raw_kid, str) else ""
    return alg, kid


def _authenticate_via_supabase_fallback(token: str, cause: Exception) -> AuthenticatedUser:
    credentials_exception = _credentials_exception()
    logger.warning(
        "[SECURITY] Local HS256 JWT verification failed. Falling back to Supabase API "
        "because ALLOW_SUPABASE_AUTH_FALLBACK is enabled."
    )
    if not supabase:
        raise credentials_exception from cause

    try:
        user_response = supabase.auth.get_user(token)
    except HTTPException:
        raise
    except Exception as fallback_error:
        logger.exception("[SECURITY] Supabase fallback token validation failed.")
        raise credentials_exception from fallback_error

    if not user_response or not user_response.user:
        raise credentials_exception from cause

    user_id = user_response.user.id
    email = user_response.user.email
    if not user_id or not email:
        raise credentials_exception from cause

    provider = _extract_provider({"app_metadata": getattr(user_response.user, "app_metadata", None)})
    return AuthenticatedUser(user_id=user_id, email=email, provider=provider)


def _decode_asymmetric_jwt(token: str, alg: str, kid: str) -> dict[str, Any]:
    safe_alg = _sanitize_header_label(alg, 16)
    safe_kid = _sanitize_header_label(kid, 64)
    if not kid or len(kid) > MAX_KID_LENGTH:
        logger.warning("[AUTH] JWT rejected: reason=invalid_kid alg=%s kid=%s", safe_alg, safe_kid)
        raise _credentials_exception()

    try:
        signing_key = jwks_key_store.get_signing_key(jwks_url=_jwks_url(), kid=kid, alg=alg)
    except JwksKeyNotFoundError as key_error:
        logger.warning("[AUTH] JWT rejected: reason=unknown_kid alg=%s kid=%s", safe_alg, safe_kid)
        raise _credentials_exception() from key_error
    except JwksUnavailableError as unavailable_error:
        logger.error("[AUTH] JWKS unavailable during token verification: alg=%s", safe_alg)
        raise _jwks_unavailable_exception() from unavailable_error

    return jwt.decode(
        token,
        signing_key,
        algorithms=[alg],
        audience=settings.SUPABASE_JWT_AUDIENCE,
        issuer=_jwt_issuer(),
        options={"require": REQUIRED_JWT_CLAIMS},
    )


def _decode_hs256_jwt(token: str) -> dict[str, Any]:
    if not settings.has_valid_hs256_secret:
        raise jwt.InvalidSignatureError("HS256 verification is disabled without a valid secret.")

    return jwt.decode(
        token,
        settings.SUPABASE_JWT_SECRET.strip(),
        algorithms=["HS256"],
        audience=settings.SUPABASE_JWT_AUDIENCE,
        issuer=_jwt_issuer(),
        options={"require": REQUIRED_JWT_CLAIMS},
    )


def _decode_authenticated_user(token: str) -> AuthenticatedUser:
    credentials_exception = _credentials_exception()
    alg, kid = _parse_token_header(token)
    safe_alg = _sanitize_header_label(alg, 16)
    safe_kid = _sanitize_header_label(kid, 64)

    try:
        if alg in EXPECTED_ASYMMETRIC_KEY_TYPES:
            payload = _decode_asymmetric_jwt(token, alg, kid)
        elif alg == "HS256":
            payload = _decode_hs256_jwt(token)
        else:
            logger.warning("[AUTH] JWT rejected: reason=unsupported_alg alg=%s kid=%s", safe_alg, safe_kid)
            raise credentials_exception
    except jwt.InvalidSignatureError as signature_error:
        if alg == "HS256" and _is_dev_fallback_allowed():
            return _authenticate_via_supabase_fallback(token, signature_error)
        logger.warning("[AUTH] JWT rejected: reason=invalid_signature alg=%s kid=%s", safe_alg, safe_kid)
        raise credentials_exception from signature_error
    except jwt.PyJWTError as jwt_error:
        logger.warning(
            "[AUTH] JWT rejected: reason=%s alg=%s kid=%s",
            type(jwt_error).__name__,
            safe_alg,
            safe_kid,
        )
        raise credentials_exception from jwt_error

    raw_user_id = payload.get("sub")
    raw_email = payload.get("email")
    user_id = raw_user_id.strip() if isinstance(raw_user_id, str) else ""
    email = raw_email.strip() if isinstance(raw_email, str) else ""
    if not user_id or not email:
        raise credentials_exception

    return AuthenticatedUser(
        user_id=user_id,
        email=email,
        provider=_extract_provider(payload),
    )


def get_current_authenticated_user(
    authorization: str | None = Header(default=None),
) -> AuthenticatedUser:
    token = _extract_bearer_token(authorization)
    return _decode_authenticated_user(token)


def get_current_authenticated_profile(
    authenticated_user: AuthenticatedUser | str = Depends(get_current_authenticated_user),
    db: Session = Depends(get_db),
) -> Profile:
    resolved_user = (
        get_current_authenticated_user(authenticated_user)
        if isinstance(authenticated_user, str)
        else authenticated_user
    )

    return AuthService.ensure_profile(
        db=db,
        user_id=resolved_user.user_id,
        email=resolved_user.email,
        provider=resolved_user.provider,
    )


def get_current_approved_profile(
    profile: Profile = Depends(get_current_authenticated_profile),
) -> Profile:
    if not profile.is_approved:
        raise HTTPException(status_code=403, detail="Waiting for admin approval")
    return profile


def get_current_user_id(
    profile: Profile = Depends(get_current_approved_profile),
) -> str:
    if not profile.is_approved:
        raise HTTPException(status_code=403, detail="Waiting for admin approval")
    return profile.id


def get_current_admin_profile(
    profile: Profile = Depends(get_current_approved_profile),
) -> Profile:
    if profile.role != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return profile


def get_current_admin_user(
    profile: Profile = Depends(get_current_admin_profile),
) -> str:
    return profile.id
