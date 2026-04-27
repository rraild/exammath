from typing import Any, List, Optional

from fastapi import APIRouter, HTTPException

from backend.core.deps import AdminUser, CurrentUser, DbSession
from backend.repositories.class_repo import ClassRepository
from backend.repositories.user_repo import UserRepository
from backend.schemas.class_ import (
    ClassAddMember,
    ClassCreate,
    ClassDetailResponse,
    ClassMemberDetail,
    ClassMemberResponse,
    ClassResponse,
)
from backend.services.class_service import ClassService

router = APIRouter(prefix="/api/classes", tags=["classes"])


def get_service(db: DbSession) -> ClassService:
    return ClassService(
        class_repo=ClassRepository(db), user_repo=UserRepository(db)
    )


@router.post("", response_model=ClassResponse)
async def create_class(
    data: ClassCreate, current_user: AdminUser, db: DbSession
) -> ClassResponse:
    return await get_service(db).create(data, current_user.id)


@router.get("", response_model=list[ClassResponse])
async def get_classes(
    current_user: CurrentUser, db: DbSession
) -> list[ClassResponse]:
    return await get_service(db).get_list(current_user.id, current_user.role)


@router.get("/{class_id}", response_model=ClassResponse)
async def get_class(
    class_id: int, current_user: CurrentUser, db: DbSession
) -> ClassResponse:
    return await get_service(db).get_one(class_id)


@router.get("/{class_id}/details", response_model=ClassDetailResponse)
async def get_class_details(
    class_id: int, current_user: CurrentUser, db: DbSession
) -> ClassDetailResponse:
    service = get_service(db)
    class_data = await service.get_one(class_id)

    is_member = class_data.created_by == current_user.id or any(
        m.user_id == current_user.id for m in class_data.members
    )
    if not is_member and current_user.role != "admin":
        raise HTTPException(403, "Нет доступа к этому классу")

    teacher: Optional[ClassMemberDetail] = None
    students: List[ClassMemberDetail] = []

    for m in class_data.members:
        f_name = getattr(m, "full_name", None)
        member_detail = ClassMemberDetail(
            id=m.user_id, username=m.username, full_name=f_name, role=m.role
        )
        if m.role == "teacher" or m.user_id == class_data.created_by:
            teacher = member_detail
        else:
            students.append(member_detail)

    students.sort(key=lambda x: (x.full_name or x.username).lower())

    members: List[ClassMemberDetail] = []
    if teacher:
        members.append(teacher)
    members.extend(students)

    assignments: List[Any] = []

    return ClassDetailResponse(
        id=class_data.id,
        name=class_data.name,
        members=members,
        assignments=assignments,
    )


@router.post("/{class_id}/members", response_model=ClassMemberResponse)
async def add_member(
    class_id: int, data: ClassAddMember, current_user: AdminUser, db: DbSession
) -> ClassMemberResponse:
    return await get_service(db).add_member(class_id, data)


@router.delete("/{class_id}/members/{user_id}")
async def remove_member(
    class_id: int, user_id: int, current_user: AdminUser, db: DbSession
) -> dict[str, bool]:
    await get_service(db).remove_member(class_id, user_id)
    return {"ok": True}


@router.delete("/{class_id}")
async def delete_class(
    class_id: int, current_user: AdminUser, db: DbSession
) -> dict[str, bool]:
    await get_service(db).delete(class_id)
    return {"ok": True}
