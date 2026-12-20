import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.exc import SQLAlchemyError

from app.api.v1.endpoints import admin, auth, todos
from app.core.config import Settings, settings
from app.core.rate_limit import RequestGuardMiddleware
from app.db.database import SessionLocal
from app.services.auth_service import AuthService

logger = logging.getLogger(__name__)

ALLOWED_CORS_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
ALLOWED_CORS_HEADERS = ["Authorization", "Content-Type"]


def build_allowed_origins(app_settings: Settings) -> list[str]:
    frontend_origin = app_settings.FRONTEND_URL.strip().rstrip("/")
    origins: list[str] = [frontend_origin] if frontend_origin else []
    if app_settings.is_local_environment:
        for local_origin in ("http://127.0.0.1:3000", "http://localhost:3000"):
            if local_origin not in origins:
                origins.append(local_origin)
    return origins


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    if settings.normalized_admin_email:
        db = SessionLocal()
        try:
            profile, updated = AuthService.ensure_configured_admin(db)
            admin_email = settings.ADMIN_EMAIL.strip()
            if profile and updated:
                logger.info("[ADMIN] Auto-promoted %s to admin.", admin_email)
            elif profile:
                logger.info("[ADMIN] %s is already admin.", admin_email)
            else:
                logger.info(
                    "[ADMIN] Admin profile not found yet. Please sign up with: %s",
                    admin_email,
                )
        except SQLAlchemyError as error:
            logger.warning(
                "[ADMIN] Skipping startup admin check because database is unreachable (%s).",
                type(error).__name__,
            )
        finally:
            db.close()
    yield


def create_app(app_settings: Settings = settings) -> FastAPI:
    is_local = app_settings.is_local_environment
    application = FastAPI(
        title=app_settings.PROJECT_NAME,
        lifespan=lifespan,
        docs_url="/docs" if is_local else None,
        redoc_url="/redoc" if is_local else None,
        openapi_url="/openapi.json" if is_local else None,
    )

    application.add_middleware(
        RequestGuardMiddleware,
        max_body_bytes=app_settings.MAX_REQUEST_BODY_BYTES,
        requests_per_minute=app_settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
        trust_cloudflare_headers=app_settings.TRUST_CLOUDFLARE_HEADERS,
    )
    application.add_middleware(
        CORSMiddleware,
        allow_origins=build_allowed_origins(app_settings),
        allow_credentials=True,
        allow_methods=ALLOWED_CORS_METHODS,
        allow_headers=ALLOWED_CORS_HEADERS,
    )

    application.include_router(todos.router, prefix="/api/v1/todos", tags=["todos"])
    application.include_router(admin.router, prefix="/api/v1/admin", tags=["admin"])
    application.include_router(auth.router, prefix="/api/v1/auth", tags=["auth"])

    @application.get("/")
    def read_root() -> dict[str, str]:
        return {"message": f"Welcome to {app_settings.PROJECT_NAME}"}

    return application


app = create_app(settings)
