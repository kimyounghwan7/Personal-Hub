from datetime import date, datetime
from typing import Optional

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.db.database import Base
from app.models.profile import Profile


class Todo(Base):
    """Account-isolated todo item supporting multi-day calendar spans and S7 soft-delete.

    S2: Same user may create multiple todos with identical titles on different dates.
    S6/S7: Live queries filter `deleted_at IS NULL`.
    """

    __tablename__ = "Todos"

    id: Mapped[str] = mapped_column(
        String,
        primary_key=True,
        index=True,
        server_default=func.gen_random_uuid(),
    )
    user_id: Mapped[str] = mapped_column(
        String,
        ForeignKey("Profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(2000), nullable=True)
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pending",
        server_default="pending",
    )
    category: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="Work",
        server_default="Work",
    )
    started_on: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    due_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    priority: Mapped[int] = mapped_column(Integer, nullable=False, default=2, server_default="2")
    google_event_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
    deleted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    deleted_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    delete_reason: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)

    owner: Mapped[Profile] = relationship("Profile")
