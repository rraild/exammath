from fastapi import HTTPException

from backend.domain.models.class_ import SchoolClass
from backend.domain.models.user import User
from backend.repositories.class_repo import ClassRepository
from backend.repositories.user_repo import UserRepository
from backend.schemas.class_ import (
    ClassAddMember,
    ClassAssignmentResponse,
    ClassCreate,
    ClassDetailResponse,
    ClassMemberDetail,
    ClassMemberResponse,
    ClassResponse,
)


class ClassService:
    def __init__(
        self, class_repo: ClassRepository, user_repo: UserRepository
    ) -> None:
        self._classes = class_repo
        self._users = user_repo

    async def create(
        self, data: ClassCreate, created_by: int
    ) -> ClassResponse:
        sc = await self._classes.create(
            data.name, data.description, created_by
        )
        return self._to_response(sc)

    async def get_list(self, user_id: int, role: str) -> list[ClassResponse]:
        if role == "admin":
            classes = await self._classes.get_all()
        elif role == "teacher":
            classes = await self._classes.get_for_teacher(user_id)
        else:
            classes = await self._classes.get_for_user(user_id)
        return [
            self._to_response(c, include_email=role == "admin")
            for c in classes
        ]

    async def get_one(self, class_id: int, viewer: User) -> ClassResponse:
        sc = await self._classes.get_by_id(class_id)
        if not sc:
            raise HTTPException(404, "Класс не найден")
        if (
            viewer.role != "admin"
            and viewer.id != sc.created_by
            and not any(member.user_id == viewer.id for member in sc.members)
        ):
            raise HTTPException(403, "Нет доступа к этому классу")
        return self._to_response(sc, include_email=viewer.role == "admin")

    async def details(
        self, classes: list[ClassResponse]
    ) -> list[ClassDetailResponse]:
        assignments = await self._classes.assignments([c.id for c in classes])
        return [_class_details(c, assignments.get(c.id, [])) for c in classes]

    async def add_member(
        self, class_id: int, data: ClassAddMember
    ) -> ClassMemberResponse:
        sc = await self._classes.get_by_id(class_id)
        if not sc:
            raise HTTPException(404, "Класс не найден")

        user = await self._users.get_by_id(data.user_id)
        if not user:
            raise HTTPException(404, "Пользователь не найден")

        existing = await self._classes.get_member(class_id, data.user_id)
        if existing:
            raise HTTPException(400, "Пользователь уже в классе")

        member = await self._classes.add_member(
            class_id, data.user_id, data.role
        )
        return ClassMemberResponse(
            id=member.id,
            user_id=user.id,
            username=user.username,
            email=user.email,
            role=member.role,
        )

    async def remove_member(self, class_id: int, user_id: int) -> None:
        member = await self._classes.get_member(class_id, user_id)
        if not member:
            raise HTTPException(404, "Участник не найден")
        await self._classes.remove_member(member)

    async def delete(self, class_id: int) -> None:
        sc = await self._classes.get_by_id(class_id)
        if not sc:
            raise HTTPException(404, "Класс не найден")
        await self._classes.delete(sc)

    def _to_response(
        self, sc: SchoolClass, *, include_email: bool = True
    ) -> ClassResponse:
        members = [
            ClassMemberResponse(
                id=m.id,
                user_id=m.user.id,
                username=m.user.username,
                email=m.user.email if include_email else None,
                full_name=m.user.full_name,
                role=m.role,
            )
            for m in sc.members
        ]
        return ClassResponse(
            id=sc.id,
            name=sc.name,
            description=sc.description,
            created_by=sc.created_by,
            created_at=sc.created_at,
            members=members,
        )


def _class_details(
    class_data: ClassResponse, assignments: list[ClassAssignmentResponse]
) -> ClassDetailResponse:
    members = [
        ClassMemberDetail(
            id=m.user_id,
            username=m.username,
            full_name=m.full_name,
            role=m.role,
        )
        for m in class_data.members
    ]
    members.sort(
        key=lambda m: (
            m.role != "teacher",
            (m.full_name or m.username).casefold(),
        )
    )

    return ClassDetailResponse(
        id=class_data.id,
        name=class_data.name,
        members=members,
        assignments=assignments,
    )
