from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.security import get_current_admin_profile
from app.db.database import get_db
from app.models.profile import Profile
from app.schemas.user import UserResponse
from app.services.admin_queries import (
    DEFAULT_ADMIN_USERS_LIMIT,
    MAX_ADMIN_USERS_LIMIT,
    AdminQueries,
)
from app.services.admin_service import AdminService

router = APIRouter()


@router.get("/users", response_model=List[UserResponse])
def get_all_users(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=DEFAULT_ADMIN_USERS_LIMIT, ge=1, le=MAX_ADMIN_USERS_LIMIT),
    _admin_profile: Profile = Depends(get_current_admin_profile),
    db: Session = Depends(get_db),
) -> List[Profile]:
    """Retrieve users with bounded pagination. Admin only."""
    return AdminQueries.list_users(db=db, limit=limit, offset=offset)


@router.delete("/users/{target_user_id}")
def delete_user(
    target_user_id: str,
    admin_profile: Profile = Depends(get_current_admin_profile),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Delete a user account. Admin only."""
    AdminService.delete_user_as_admin(
        db=db,
        admin_user_id=str(admin_profile.id),
        target_user_id=target_user_id,
    )
    return {"message": "User deleted successfully"}


@router.patch("/users/{target_user_id}/approve")
def approve_user(
    target_user_id: str,
    _admin_profile: Profile = Depends(get_current_admin_profile),
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Approve a pending user account. Admin only."""
    AdminService.approve_user(db=db, target_user_id=target_user_id)
    return {"message": "User approved successfully"}
