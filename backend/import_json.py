import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from itertools import batched
import json
import os
import sys

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.auth import hash_password
from backend.database import Base, async_session, engine
from backend.domain.models import Task, User, UserStats


@asynccontextmanager
async def _get_session(
    db_session: AsyncSession | None,
) -> AsyncIterator[AsyncSession]:
    if db_session is not None:
        yield db_session
    else:
        async with async_session() as session:
            yield session


async def import_tasks(
    json_path: str, db_session: AsyncSession | None = None
) -> None:
    if db_session is None:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    imported = 0
    updated = 0

    async with _get_session(db_session) as db:
        # Fetch existing rows once per batch, including duplicates in one file.
        for batch in batched(data, 500):
            ids = {str(item["id"]) for item in batch if item.get("id")}
            result = await db.scalars(
                select(Task).where(Task.fipi_id.in_(ids))
            )
            by_id = {task.fipi_id: task for task in result}
            for item in batch:
                if not item.get("id"):
                    continue
                fipi_id = str(item["id"])
                task = by_id.get(fipi_id)
                if task is None:
                    task = Task(fipi_id=fipi_id, guid=item.get("guid", ""))
                    db.add(task)
                    by_id[fipi_id] = task
                    imported += 1
                else:
                    updated += 1
                task.text = item.get("text", "")
                task.images = item.get("images", [])
                task.inline_images = item.get("inline_images", [])
                task.tables = item.get("tables", [])
                task.task_type = item.get("type", 0)
                task.hint = item.get("hint", "")
                # A missing answer must not erase a correction from the admin panel.
                if item.get("answer") not in (None, ""):
                    task.answer = str(item["answer"])
            await db.flush()

        if db_session is None:
            await db.commit()

    print(f"Imported: {imported}, updated: {updated}")


async def create_admin() -> None:
    username = os.getenv("ADMIN_USERNAME", "admin")
    email = os.getenv("ADMIN_EMAIL", "admin@exammath.local")
    password = os.getenv("ADMIN_PASSWORD")
    if not password:
        return
    if len(password) < 12:
        raise ValueError("ADMIN_PASSWORD must be at least 12 characters")

    async with async_session() as db:
        result = await db.execute(
            select(User).where(User.username == username)
        )
        if result.scalar_one_or_none():
            return

        admin_user = User(
            username=username,
            email=email,
            hashed_password=hash_password(password),
            role="admin",
            stats=UserStats(),
        )
        db.add(admin_user)
        await db.commit()


async def main() -> None:
    try:
        path = sys.argv[1] if len(sys.argv) > 1 else "fipi_questions.json"
        await import_tasks(path)
        await create_admin()
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
