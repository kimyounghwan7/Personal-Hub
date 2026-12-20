from typing import List

from sqlalchemy.orm import Session

from app.models.profile import Profile

DEFAULT_ADMIN_USERS_LIMIT = 100
MAX_ADMIN_USERS_LIMIT = 1000


class AdminQueries:
    @staticmethod
    def list_users(
        db: Session,
        limit: int = DEFAULT_ADMIN_USERS_LIMIT,
        offset: int = 0,
    ) -> List[Profile]:
        bounded_limit = max(1, min(limit, MAX_ADMIN_USERS_LIMIT))
        bounded_offset = max(0, offset)
        return (
            db.query(Profile)
            .order_by(Profile.created_at.desc(), Profile.id.asc())
            .offset(bounded_offset)
            .limit(bounded_limit)
            .all()
        )
