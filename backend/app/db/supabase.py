import logging

from supabase import Client, create_client

from app.core.config import settings

logger = logging.getLogger(__name__)


def get_supabase_client() -> Client | None:
    if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
        logger.warning("Supabase credentials not found in environment variables.")
        return None
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)


supabase = get_supabase_client()
