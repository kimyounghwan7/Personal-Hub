from datetime import date, datetime, time, timezone
from typing import List, Optional

from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.models.todo import Todo

MAX_TODOS_PER_USER = 500


class TodoQueries:
    @staticmethod
    def list_todos(
        db: Session,
        user_id: str,
        limit: int = MAX_TODOS_PER_USER,
    ) -> List[Todo]:
        bounded_limit = max(1, min(limit, MAX_TODOS_PER_USER))
        return (
            db.query(Todo)
            .filter(Todo.user_id == user_id, Todo.deleted_at.is_(None))
            .order_by(
                Todo.due_date.asc().nullslast(),
                Todo.created_at.desc(),
                Todo.id.asc(),
            )
            .limit(bounded_limit)
            .all()
        )

    @staticmethod
    def list_calendar_todos(
        db: Session,
        user_id: str,
        from_date: Optional[date] = None,
        to_date: Optional[date] = None,
        include_undated: bool = True,
        limit: int = MAX_TODOS_PER_USER,
    ) -> List[Todo]:
        bounded_limit = max(1, min(limit, MAX_TODOS_PER_USER))
        query = db.query(Todo).filter(
            Todo.user_id == user_id,
            Todo.deleted_at.is_(None),
        )

        if from_date and to_date:
            window_start = datetime.combine(from_date, time.min, tzinfo=timezone.utc)
            window_end = datetime.combine(to_date, time.max, tzinfo=timezone.utc)
            starts_before_window_end = or_(
                and_(Todo.started_on.is_not(None), Todo.started_on <= to_date),
                and_(Todo.started_on.is_(None), Todo.due_date <= window_end),
            )
            overlap_condition = and_(
                Todo.due_date.is_not(None),
                Todo.due_date >= window_start,
                starts_before_window_end,
            )
            if include_undated:
                query = query.filter(or_(overlap_condition, Todo.due_date.is_(None)))
            else:
                query = query.filter(overlap_condition)

        return (
            query.order_by(
                Todo.due_date.asc().nullslast(),
                Todo.created_at.desc(),
                Todo.id.asc(),
            )
            .limit(bounded_limit)
            .all()
        )
