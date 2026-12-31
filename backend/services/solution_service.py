from datetime import datetime, timezone
import os
from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile
from starlette.concurrency import run_in_threadpool

from backend.core.config import UPLOAD_DIR
from backend.domain.models.solution import Solution
from backend.domain.models.task import Task
from backend.image_utils import MAX_FILE_SIZE_MB, compress_image
from backend.repositories.solution_repo import SolutionRepository
from backend.repositories.task_repo import TaskRepository
from backend.repositories.user_repo import UserRepository
from backend.schemas.solution import (
    CheckAnswerResponse,
    SolutionCreate,
    SolutionResponse,
    UploadResponse,
)
from backend.services.attachments import remove_files


class SolutionService:
    def __init__(
        self,
        solution_repo: SolutionRepository,
        task_repo: TaskRepository,
        user_repo: UserRepository,
    ) -> None:
        self._solutions = solution_repo
        self._tasks = task_repo
        self._users = user_repo

    def _is_answer_correct(self, expected: str | None, actual: str) -> bool:
        if not expected:
            return False
        return (
            actual.strip().replace(",", ".").lower()
            == expected.strip().replace(",", ".").lower()
        )

    def _update_task_stats(
        self,
        task: Task,
        correct: bool,
        is_first_try: bool,
        has_solved_before: bool,
    ) -> None:
        if is_first_try:
            task.total_attempts += 1

        if correct and not has_solved_before:
            task.solved_count += 1

    async def _update_user_stats(
        self,
        user_id: int,
        correct: bool,
        has_solved_before: bool,
        task_type: int,
    ) -> None:
        stats = await self._users.get_stats(user_id)
        if not stats:
            stats = await self._users.create_stats(user_id)

        stats.total_attempts += 1
        stats.last_activity = datetime.now(timezone.utc)

        if correct:
            stats.correct_attempts += 1
            stats.streak_current += 1
            if stats.streak_current > stats.streak_max:
                stats.streak_max = stats.streak_current
            if not has_solved_before:
                stats.tasks_solved += 1
        else:
            stats.streak_current = 0

        type_key = str(task_type)
        by_type = dict(stats.stats_by_type) if stats.stats_by_type else {}
        by_type.setdefault(type_key, {"attempts": 0, "correct": 0})
        by_type[type_key]["attempts"] += 1
        if correct:
            by_type[type_key]["correct"] += 1
        stats.stats_by_type = by_type

    async def check_answer(
        self, task_id: int, answer: str, user_id: int
    ) -> CheckAnswerResponse:
        task = await self._tasks.get_by_id(task_id)
        if not task:
            raise HTTPException(404, "Задание не найдено")

        correct = self._is_answer_correct(task.answer, answer)

        existing_solutions = await self._solutions.get_user_task_solutions(
            user_id, task_id
        )
        is_first_try = not any(
            s.is_correct is not None for s in existing_solutions
        )
        has_solved_before = any(s.is_correct for s in existing_solutions)

        self._update_task_stats(task, correct, is_first_try, has_solved_before)
        await self._update_user_stats(
            user_id, correct, has_solved_before, task.task_type
        )

        await self._solutions.create(
            user_id=user_id, task_id=task_id, answer=answer, is_correct=correct
        )

        return CheckAnswerResponse(
            correct=correct,
            correct_answer=task.answer if not correct else None,
        )

    async def upsert(
        self, data: SolutionCreate, user_id: int
    ) -> SolutionResponse:
        task = await self._tasks.get_by_id(data.task_id)
        if not task:
            raise HTTPException(404, "Задание не найдено")

        existing = await self._solutions.get_latest_for_user_task(
            user_id, data.task_id
        )
        if existing:
            existing.content = data.content
            existing.answer = data.answer
            existing.updated_at = datetime.now(timezone.utc)
            solution = await self._solutions.save(existing)
        else:
            solution = await self._solutions.create(
                user_id=user_id,
                task_id=data.task_id,
                content=data.content,
                answer=data.answer,
            )
        return self._to_response(solution)

    async def get_my_solutions(
        self, user_id: int, task_id: int
    ) -> list[SolutionResponse]:
        solutions = await self._solutions.get_user_task_solutions(
            user_id, task_id
        )
        return [self._to_response(s) for s in solutions]

    async def get_all_for_task(
        self, task_id: int, students: list[int] | None
    ) -> list[SolutionResponse]:
        solutions = await self._solutions.get_all_for_task(task_id, students)
        return [self._to_response(s) for s in solutions]

    async def upload_file(
        self, solution_id: int, user_id: int, file: UploadFile
    ) -> UploadResponse:
        solution = await self._solutions.get_by_id(solution_id)
        if not solution or solution.user_id != user_id:
            raise HTTPException(404, "Решение не найдено")

        original_name = file.filename or ""
        if (
            not original_name.strip()
            or len(original_name) > 255
            or "/" in original_name
            or "\\" in original_name
        ):
            raise HTTPException(400, "Недопустимое имя файла")
        ext = Path(original_name).suffix.lower()
        limit = (5 if ext == ".txt" else MAX_FILE_SIZE_MB) * 1024 * 1024
        raw_bytes = await file.read(limit + 1)
        if len(raw_bytes) > limit:
            raise HTTPException(413, "Файл слишком большой")

        if ext == ".txt":
            compressed_bytes = raw_bytes
            unique_name = f"{uuid.uuid4()}.txt"
        else:
            try:
                compressed_bytes, compressed_name = await run_in_threadpool(
                    compress_image, raw_bytes, original_name
                )
                unique_name = (
                    f"{uuid.uuid4()}{os.path.splitext(compressed_name)[1]}"
                )
            except ValueError as e:
                raise HTTPException(400, str(e)) from e

        path = Path(UPLOAD_DIR) / unique_name
        try:
            await run_in_threadpool(path.write_bytes, compressed_bytes)
            sf = await self._solutions.add_file(
                solution_id=solution_id,
                filename=original_name,
                filepath=unique_name,
                file_type=file.content_type,
            )
        except Exception:
            await remove_files([unique_name])
            raise

        return UploadResponse(
            id=sf.id, filename=unique_name, original=original_name
        )

    def _to_response(self, s: Solution) -> SolutionResponse:
        response = SolutionResponse.model_validate(s)
        response.username = s.user.username if s.user else None
        return response

    async def delete(self, solution_id: int, user_id: int) -> None:
        solution = await self._solutions.get_by_id(solution_id)
        if not solution:
            raise HTTPException(404, "Решение не найдено")
        if solution.user_id != user_id:
            raise HTTPException(403, "Вы не можете удалить чужое решение")

        names = [file.filepath for file in solution.files]
        await self._solutions.delete(solution)
        await remove_files(names)
