from datetime import date, datetime, timezone
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

TodoStatus = Literal["pending", "completed"]
TodoCategory = Literal["Work", "Personal", "Infra", "Study"]


def _normalize_due_datetime(value: Optional[datetime]) -> Optional[datetime]:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class TodoBase(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    started_on: Optional[date] = None
    due_date: Optional[datetime] = None
    priority: int = Field(default=2, ge=1, le=5)
    category: TodoCategory = "Work"

    @field_validator("due_date")
    @classmethod
    def ensure_aware_due_date(cls, value: Optional[datetime]) -> Optional[datetime]:
        return _normalize_due_datetime(value)

    @model_validator(mode="after")
    def validate_date_span(self) -> "TodoBase":
        if self.started_on and self.due_date and self.started_on > self.due_date.date():
            raise ValueError("started_on cannot be later than due_date")
        return self


class TodoCreate(TodoBase):
    pass


class TodoUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=2000)
    status: Optional[TodoStatus] = None
    started_on: Optional[date] = None
    due_date: Optional[datetime] = None
    priority: Optional[int] = Field(default=None, ge=1, le=5)
    category: Optional[TodoCategory] = None

    @field_validator("due_date")
    @classmethod
    def ensure_aware_due_date(cls, value: Optional[datetime]) -> Optional[datetime]:
        return _normalize_due_datetime(value)

    @model_validator(mode="after")
    def validate_update_fields(self) -> "TodoUpdate":
        non_nullable_fields = ("title", "status", "priority", "category")
        for field_name in non_nullable_fields:
            if field_name in self.model_fields_set and getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null")
        if self.started_on and self.due_date and self.started_on > self.due_date.date():
            raise ValueError("started_on cannot be later than due_date")
        return self


class TodoResponse(TodoBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    status: TodoStatus
