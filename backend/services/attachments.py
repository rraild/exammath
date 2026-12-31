from collections.abc import Iterable
import logging
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from starlette.concurrency import run_in_threadpool

from backend.core.config import UPLOAD_DIR
from backend.domain.models.user import User
from backend.repositories.user_repo import UserRepository

logger = logging.getLogger(__name__)


def attachment_path(filename: str) -> Path | None:
    root = Path(UPLOAD_DIR).resolve()
    if not filename or Path(filename).name != filename:
        return None
    path = root / filename
    if path.is_symlink() or path.resolve().parent != root:
        return None
    return path


def _remove_files(filenames: Iterable[str]) -> None:
    for name in filenames:
        path = attachment_path(name)
        if path is None:
            continue
        try:
            path.unlink(missing_ok=True)
        except OSError:
            logger.exception("Could not remove attachment %s", name)


async def remove_files(filenames: Iterable[str]) -> None:
    await run_in_threadpool(_remove_files, filenames)


async def delete_account_and_files(repo: UserRepository, user: User) -> None:
    names = await repo.attachment_names(user.id)
    try:
        await repo.delete(user)
    except IntegrityError as exc:
        raise HTTPException(
            409,
            "Нельзя удалить пользователя, пока на него ссылаются другие записи",
        ) from exc
    await remove_files(names)
