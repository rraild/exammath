from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.domain.models.task import Task, TaskVote
from backend.schemas.task import (
    TaskAdminListResponse,
    TaskAdminResponse,
    TaskListResponse,
    TaskResponse,
    TaskSearchQuery,
)


class TaskRepository:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_by_id(self, task_id: int) -> Task | None:
        result = await self._db.execute(select(Task).where(Task.id == task_id))
        return result.scalar_one_or_none()

    async def get_many_by_ids(self, task_ids: list[int]) -> dict[int, Task]:
        result = await self._db.execute(
            select(Task).where(Task.id.in_(task_ids))
        )
        return {t.id: t for t in result.scalars().all()}

    async def get_paginated(
        self, query: TaskSearchQuery, *, is_admin: bool = False
    ) -> TaskListResponse | TaskAdminListResponse:
        filters = []
        if query.task_type is not None:
            filters.append(Task.task_type == query.task_type)
        if query.filter == "untyped":
            filters.append(~Task.task_type.between(1, 19))
        elif query.filter == "no_answer":
            filters.append(
                and_(
                    Task.task_type.between(1, 12),
                    or_(Task.answer.is_(None), Task.answer == ""),
                )
            )
        if query.search:
            filters.append(Task.text.ilike(f"%{query.search}%"))

        page, per_page = query.page, query.per_page
        count = select(func.count(Task.id)).where(*filters)
        total = (await self._db.execute(count)).scalar_one()
        pages = max(1, (total + per_page - 1) // per_page)
        rows = select(Task).where(*filters).order_by(Task.id)
        db_tasks = (
            await self._db.scalars(
                rows.offset((page - 1) * per_page).limit(per_page)
            )
        ).all()

        if is_admin:
            tasks_admin = [
                TaskAdminResponse.model_validate(t) for t in db_tasks
            ]
            return TaskAdminListResponse(
                tasks=tasks_admin, total=total, page=page, pages=pages
            )

        tasks = [TaskResponse.model_validate(t) for t in db_tasks]
        return TaskListResponse(
            tasks=tasks, total=total, page=page, pages=pages
        )

    async def update(self, task: Task, **fields: object) -> Task:
        for key, value in fields.items():
            if value is not None or key in {"answer", "hint"}:
                setattr(task, key, value)
        await self._db.commit()
        await self._db.refresh(task)
        return task

    async def get_vote(
        self, task_id: int, user_id: int, *, lock: bool = False
    ) -> TaskVote | None:
        query = select(TaskVote).where(
            TaskVote.user_id == user_id, TaskVote.task_id == task_id
        )
        if lock:
            query = query.with_for_update()
        return await self._db.scalar(query)

    async def set_vote(
        self, task_id: int, user_id: int, vote: str | None
    ) -> Task | None:
        # Serialize counter and vote changes for the same task in MariaDB.
        task = await self._db.scalar(
            select(Task)
            .where(Task.id == task_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if task is None:
            return None
        existing = await self.get_vote(task_id, user_id, lock=True)
        old = existing.vote_type if existing else None
        if old == vote:
            return task
        task.likes = max(
            0, task.likes + int(vote == "like") - int(old == "like")
        )
        task.dislikes = max(
            0, task.dislikes + int(vote == "dislike") - int(old == "dislike")
        )
        if existing and vote is None:
            await self._db.delete(existing)
        elif existing and vote is not None:
            existing.vote_type = vote
        else:
            self._db.add(
                TaskVote(user_id=user_id, task_id=task_id, vote_type=vote)
            )
        await self._db.commit()
        return task
