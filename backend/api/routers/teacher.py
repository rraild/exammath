from fastapi import APIRouter, HTTPException

from backend.core.deps import (
    DbSession,
    TeacherOrAdmin,
    get_class_service,
    get_variant_service,
)
from backend.repositories.class_repo import ClassRepository
from backend.repositories.user_repo import UserRepository
from backend.schemas.auth import StudentSummary, UserResponse
from backend.schemas.class_ import ClassResponse
from backend.schemas.variant import VariantCreate, VariantResponse

router = APIRouter(prefix="/api/teacher", tags=["teacher"])


@router.get("/classes", response_model=list[ClassResponse])
async def get_my_classes(
    current_user: TeacherOrAdmin, db: DbSession
) -> list[ClassResponse]:
    return await get_class_service(db).get_list(
        current_user.id, current_user.role
    )


@router.get("/classes/{class_id}/students", response_model=list[UserResponse])
async def get_class_students(
    class_id: int, current_user: TeacherOrAdmin, db: DbSession
) -> list[UserResponse]:
    class_repo = ClassRepository(db)
    sc = await class_repo.get_by_id(class_id)
    if not sc:
        raise HTTPException(404, "Класс не найден")

    if current_user.role == "teacher":
        member = await class_repo.get_member(class_id, current_user.id)
        if not member or member.role != "teacher":
            raise HTTPException(403, "Нет доступа к этому классу")

    students = await class_repo.get_students_in_class(class_id)
    return [UserResponse.model_validate(u) for u in students]


@router.post("/variants", response_model=VariantResponse)
async def create_variant(
    data: VariantCreate, current_user: TeacherOrAdmin, db: DbSession
) -> VariantResponse:
    return await get_variant_service(db).create(data, current_user)


@router.get("/variants", response_model=list[VariantResponse])
async def get_my_variants(
    current_user: TeacherOrAdmin, db: DbSession
) -> list[VariantResponse]:
    return await get_variant_service(db).get_for_teacher(
        current_user.id, current_user.role
    )


@router.get("/students", response_model=list[StudentSummary])
async def get_students(
    current_user: TeacherOrAdmin, db: DbSession
) -> list[StudentSummary]:
    user_repo = UserRepository(db)
    class_repo = ClassRepository(db)

    if current_user.role == "admin":
        students = await user_repo.get_by_role("student")
    else:
        student_ids = await class_repo.student_ids(current_user.id)
        students = await user_repo.get_many_by_ids(student_ids)

    return [
        StudentSummary.model_validate(user, from_attributes=True)
        for user in students
    ]
