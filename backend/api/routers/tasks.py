from typing import Annotated, cast

from fastapi import APIRouter, HTTPException, Query

from backend.core.deps import CurrentUser, DbSession
from backend.repositories.task_repo import TaskRepository
from backend.schemas.task import (
    TaskListResponse,
    TaskResponse,
    TaskSearchQuery,
    VoteRequest,
    VoteResponse,
)

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


@router.get("", response_model=TaskListResponse)
async def get_tasks(
    db: DbSession,
    query: Annotated[TaskSearchQuery, Query()],
) -> TaskListResponse:
    return cast(
        TaskListResponse,
        await TaskRepository(db).get_paginated(query),
    )


@router.get("/{task_id}", response_model=TaskResponse)
async def get_task(task_id: int, db: DbSession) -> TaskResponse:
    task = await TaskRepository(db).get_by_id(task_id)
    if not task:
        raise HTTPException(404, "Задание не найдено")
    return TaskResponse.model_validate(task)


@router.get("/{task_id}/vote")
async def get_my_vote(
    task_id: int, current_user: CurrentUser, db: DbSession
) -> dict[str, str | None]:
    vote = await TaskRepository(db).get_vote(task_id, current_user.id)
    return {"vote": vote.vote_type if vote else None}


@router.post("/{task_id}/vote")
async def vote_task(
    task_id: int, data: VoteRequest, current_user: CurrentUser, db: DbSession
) -> VoteResponse:
    task = await TaskRepository(db).set_vote(
        task_id, current_user.id, data.vote
    )
    if task is None:
        raise HTTPException(404, "Задание не найдено")
    return VoteResponse(
        likes=task.likes, dislikes=task.dislikes, user_vote=data.vote
    )
