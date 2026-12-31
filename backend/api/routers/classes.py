from fastapi import APIRouter

from backend.core.deps import (
    AdminUser,
    CurrentUser,
    DbSession,
    get_class_service,
)
from backend.schemas.class_ import (
    ClassAddMember,
    ClassCreate,
    ClassDetailResponse,
    ClassMemberResponse,
    ClassResponse,
)

router = APIRouter(prefix="/api/classes", tags=["classes"])


@router.post("", response_model=ClassResponse)
async def create_class(
    data: ClassCreate, current_user: AdminUser, db: DbSession
) -> ClassResponse:
    return await get_class_service(db).create(data, current_user.id)


@router.get("", response_model=list[ClassResponse])
async def get_classes(
    current_user: CurrentUser, db: DbSession
) -> list[ClassResponse]:
    return await get_class_service(db).get_list(
        current_user.id, current_user.role
    )


@router.get("/details")
async def get_my_class_details(
    current_user: CurrentUser, db: DbSession
) -> list[ClassDetailResponse]:
    service = get_class_service(db)
    classes = await service.get_list(current_user.id, current_user.role)
    return await service.details(classes)


@router.get("/{class_id}", response_model=ClassResponse)
async def get_class(
    class_id: int, current_user: CurrentUser, db: DbSession
) -> ClassResponse:
    return await get_class_service(db).get_one(class_id, current_user)


@router.get("/{class_id}/details", response_model=ClassDetailResponse)
async def get_class_details(
    class_id: int, current_user: CurrentUser, db: DbSession
) -> ClassDetailResponse:
    service = get_class_service(db)
    class_data = await service.get_one(class_id, current_user)

    return (await service.details([class_data]))[0]


@router.post("/{class_id}/members", response_model=ClassMemberResponse)
async def add_member(
    class_id: int, data: ClassAddMember, current_user: AdminUser, db: DbSession
) -> ClassMemberResponse:
    return await get_class_service(db).add_member(class_id, data)


@router.delete("/{class_id}/members/{user_id}")
async def remove_member(
    class_id: int, user_id: int, current_user: AdminUser, db: DbSession
) -> dict[str, bool]:
    await get_class_service(db).remove_member(class_id, user_id)
    return {"ok": True}


@router.delete("/{class_id}")
async def delete_class(
    class_id: int, current_user: AdminUser, db: DbSession
) -> dict[str, bool]:
    await get_class_service(db).delete(class_id)
    return {"ok": True}
