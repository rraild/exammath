from fastapi import HTTPException

from backend.domain.models.task import Task
from backend.domain.models.user import User
from backend.domain.models.variant import Variant
from backend.repositories.class_repo import ClassRepository
from backend.repositories.solution_repo import SolutionRepository
from backend.repositories.task_repo import TaskRepository
from backend.repositories.variant_repo import VariantRepository
from backend.schemas.task import TaskResponse
from backend.schemas.variant import (
    VariantCreate,
    VariantResponse,
    VariantStudentSolutionResponse,
    VariantUpdate,
)


class VariantService:
    def __init__(
        self,
        variant_repo: VariantRepository,
        class_repo: ClassRepository,
        task_repo: TaskRepository,
        solution_repo: SolutionRepository,
    ) -> None:
        self._classes = class_repo
        self._variants = variant_repo
        self._tasks = task_repo
        self._solutions = solution_repo

    async def _check_assignment(
        self, class_id: int | None, user: User
    ) -> None:
        if class_id is None:
            return
        if not await self._classes.get_by_id(class_id):
            raise HTTPException(404, "Класс не найден")
        if user.role != "admin":
            member = await self._classes.get_member(class_id, user.id)
            if not member or member.role != "teacher":
                raise HTTPException(403, "Нет доступа к этому классу")

    async def _validated_tasks(self, ids: list[int]) -> list[Task]:
        tasks = await self._tasks.get_many_by_ids(ids)
        missing = [tid for tid in ids if tid not in tasks]
        if missing:
            raise HTTPException(400, f"Задания не найдены: {missing}")
        return [tasks[tid] for tid in ids]

    async def create(
        self, data: VariantCreate, creator: User
    ) -> VariantResponse:
        await self._check_assignment(data.class_id, creator)
        tasks = await self._validated_tasks(data.task_ids)
        variant = await self._variants.create(
            title=data.title,
            description=data.description,
            created_by=creator.id,
            class_id=data.class_id,
            is_public=data.is_public,
            task_ids=data.task_ids,
        )
        return self._to_response(variant, tasks)

    async def get_for_user(
        self, user_id: int, role: str, class_ids: list[int]
    ) -> list[VariantResponse]:
        if role == "admin":
            variants = await self._variants.get_all()
        else:
            variants = await self._variants.get_visible(class_ids, user_id)

        return await self._hydrate_many(variants)

    async def get_for_teacher(
        self, user_id: int, role: str
    ) -> list[VariantResponse]:
        if role == "admin":
            variants = await self._variants.get_all()
        else:
            variants = await self._variants.get_by_creator(user_id)
        return await self._hydrate_many(variants)

    async def get_one(
        self, variant_id: int, user_id: int, role: str, class_ids: list[int]
    ) -> VariantResponse:
        variant = await self._variants.get_by_id(variant_id)
        if not variant:
            raise HTTPException(404, "Вариант не найден")

        if (
            role != "admin"
            and user_id != variant.created_by
            and not variant.is_public
        ):
            if variant.class_id not in class_ids:
                raise HTTPException(403, "Нет доступа к этому варианту")

        return await self._hydrate_one(variant)

    async def get_student_solutions(
        self, variant_id: int, student_id: int, viewer: User
    ) -> list[VariantStudentSolutionResponse]:
        variant = await self._variants.get_by_id(variant_id)
        if not variant:
            raise HTTPException(404, "Вариант не найден")

        if (
            viewer.role != "admin"
            and not variant.is_public
            and variant.class_id is None
            and variant.created_by != viewer.id
        ):
            raise HTTPException(403, "Нет доступа к этому варианту")
        if (
            viewer.role != "admin"
            and student_id
            not in await self._classes.student_ids(viewer.id, variant.class_id)
        ):
            raise HTTPException(403, "Нет доступа к решениям ученика")

        task_ids = [item.task_id for item in variant.items]
        task_map = await self._tasks.get_many_by_ids(task_ids)
        solution_map = await self._solutions.get_latest_for_tasks(
            student_id, task_ids
        )

        responses: list[VariantStudentSolutionResponse] = []
        for item in variant.items:
            task = task_map.get(item.task_id)
            if not task:
                continue
            solution = solution_map.get(item.task_id)
            if solution:
                responses.append(
                    VariantStudentSolutionResponse(
                        task_id=item.task_id,
                        task_type=task.task_type,
                        answer=solution.answer,
                        is_correct=solution.is_correct,
                        content=solution.content or [],
                        files=solution.files,
                    )
                )
            else:
                responses.append(
                    VariantStudentSolutionResponse(
                        task_id=item.task_id, task_type=task.task_type
                    )
                )
        return responses

    async def update(
        self, variant_id: int, data: VariantUpdate, current_user: User
    ) -> VariantResponse:
        variant = await self._variants.get_by_id(variant_id)
        if not variant:
            raise HTTPException(404, "Вариант не найден")

        if (
            current_user.role != "admin"
            and variant.created_by != current_user.id
        ):
            raise HTTPException(
                403, "Вы не можете редактировать чужой вариант"
            )

        await self._check_assignment(data.class_id, current_user)
        if data.task_ids is not None:
            await self._validated_tasks(data.task_ids)

        updated = await self._variants.update(
            variant,
            title=data.title,
            description=data.description,
            class_id=data.class_id
            if "class_id" in data.model_fields_set
            else variant.class_id,
            is_public=data.is_public,
            task_ids=data.task_ids,
        )

        return await self._hydrate_one(updated)

    async def delete(self, variant_id: int, current_user: User) -> None:
        variant = await self._variants.get_by_id(variant_id)
        if not variant:
            raise HTTPException(404, "Вариант не найден")

        if (
            current_user.role != "admin"
            and variant.created_by != current_user.id
        ):
            raise HTTPException(403, "Вы не можете удалить чужой вариант")

        await self._variants.delete(variant)

    async def _hydrate_many(
        self, variants: list[Variant]
    ) -> list[VariantResponse]:
        all_task_ids = [item.task_id for v in variants for item in v.items]
        task_map = await self._tasks.get_many_by_ids(all_task_ids)
        return [
            self._to_response(
                v,
                [
                    task_map[i.task_id]
                    for i in v.items
                    if i.task_id in task_map
                ],
            )
            for v in variants
        ]

    async def _hydrate_one(self, variant: Variant) -> VariantResponse:
        task_ids = [item.task_id for item in variant.items]
        task_map = await self._tasks.get_many_by_ids(task_ids)
        return self._to_response(
            variant, [task_map[tid] for tid in task_ids if tid in task_map]
        )

    def _to_response(
        self, variant: Variant, tasks: list[Task]
    ) -> VariantResponse:
        return VariantResponse(
            id=variant.id,
            title=variant.title,
            description=variant.description,
            created_by=variant.created_by,
            class_id=variant.class_id,
            is_public=variant.is_public,
            created_at=variant.created_at,
            tasks=[TaskResponse.model_validate(t) for t in tasks],
        )
