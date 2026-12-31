from fastapi import APIRouter, HTTPException
from starlette.concurrency import run_in_threadpool

from backend.auth import hash_password, verify_password
from backend.core.deps import CurrentUser, DbSession, get_stats_service
from backend.repositories.class_repo import ClassRepository
from backend.repositories.user_repo import UserRepository
from backend.schemas.auth import (
    ChangePasswordRequest,
    ProfileUpdate,
    PublicUserResponse,
    UserResponse,
)
from backend.schemas.stats import HistoryItem, TypeStatItem, UserStatsResponse
from backend.services.attachments import delete_account_and_files

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get("/stats", response_model=UserStatsResponse)
async def get_my_stats(
    current_user: CurrentUser, db: DbSession
) -> UserStatsResponse:
    return await get_stats_service(db).get_user_stats(current_user.id)


@router.get("/history")
async def get_history(
    current_user: CurrentUser, db: DbSession
) -> list[HistoryItem]:
    return await get_stats_service(db).get_history(current_user.id)


@router.get("/type-stats", response_model=list[TypeStatItem])
async def get_my_type_stats(
    current_user: CurrentUser, db: DbSession
) -> list[TypeStatItem]:
    return await get_stats_service(db).get_type_stats(current_user.id)


@router.put("/me", response_model=UserResponse)
async def update_my_profile(
    data: ProfileUpdate, current_user: CurrentUser, db: DbSession
) -> UserResponse:
    if data.full_name is not None:
        current_user.full_name = data.full_name
    await db.commit()
    await db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.post("/change-password")
async def change_password(
    data: ChangePasswordRequest, current_user: CurrentUser, db: DbSession
) -> dict[str, bool]:
    if not await run_in_threadpool(
        verify_password, data.old_password, current_user.hashed_password
    ):
        raise HTTPException(400, "Неверный текущий пароль")
    current_user.hashed_password = await run_in_threadpool(
        hash_password, data.new_password
    )
    current_user.token_version += 1
    await UserRepository(db).save(current_user)
    return {"ok": True}


@router.delete("/me")
async def delete_account(
    current_user: CurrentUser, db: DbSession
) -> dict[str, bool]:
    await delete_account_and_files(UserRepository(db), current_user)
    return {"ok": True}


@router.get("/user/{user_id}/history")
async def get_user_history(
    user_id: int, current_user: CurrentUser, db: DbSession
) -> list[HistoryItem]:
    if current_user.id != user_id and current_user.role != "admin":
        if (
            current_user.role != "teacher"
            or user_id
            not in await ClassRepository(db).student_ids(current_user.id)
        ):
            raise HTTPException(403, "Нет доступа к истории ответов")
    return await get_stats_service(db).get_history(user_id)


@router.get("/user/{user_id}", response_model=PublicUserResponse)
async def get_user_profile(user_id: int, db: DbSession) -> PublicUserResponse:
    user = await UserRepository(db).get_by_id(user_id)
    if not user:
        raise HTTPException(404, "Пользователь не найден")
    return PublicUserResponse.model_validate(user)


@router.get("/user/{user_id}/stats", response_model=UserStatsResponse)
async def get_user_stats(user_id: int, db: DbSession) -> UserStatsResponse:
    repo = UserRepository(db)
    if not await repo.get_by_id(user_id):
        raise HTTPException(404, "Пользователь не найден")
    return await get_stats_service(db).get_user_stats(user_id)


@router.get("/user/{user_id}/type-stats", response_model=list[TypeStatItem])
async def get_user_type_stats(
    user_id: int, db: DbSession
) -> list[TypeStatItem]:
    repo = UserRepository(db)
    if not await repo.get_by_id(user_id):
        raise HTTPException(404, "Пользователь не найден")
    return await get_stats_service(db).get_type_stats(user_id)
