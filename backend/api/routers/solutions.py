from fastapi import APIRouter, HTTPException, UploadFile
from fastapi.responses import FileResponse

from backend.core.deps import (
    CurrentUser,
    DbSession,
    TeacherOrAdmin,
    get_solution_service,
)
from backend.repositories.class_repo import ClassRepository
from backend.repositories.solution_repo import SolutionRepository
from backend.schemas.solution import (
    CheckAnswerRequest,
    CheckAnswerResponse,
    SolutionCreate,
    SolutionResponse,
    UploadResponse,
)
from backend.services.attachments import attachment_path

router = APIRouter(prefix="/api/solutions", tags=["solutions"])


@router.post("/check", response_model=CheckAnswerResponse)
async def check_answer(
    data: CheckAnswerRequest, current_user: CurrentUser, db: DbSession
) -> CheckAnswerResponse:
    return await get_solution_service(db).check_answer(
        data.task_id, data.answer, current_user.id
    )


@router.post("", response_model=SolutionResponse)
async def save_solution(
    data: SolutionCreate, current_user: CurrentUser, db: DbSession
) -> SolutionResponse:
    return await get_solution_service(db).upsert(data, current_user.id)


@router.get("/task/{task_id}", response_model=list[SolutionResponse])
async def get_my_solutions(
    task_id: int, current_user: CurrentUser, db: DbSession
) -> list[SolutionResponse]:
    return await get_solution_service(db).get_my_solutions(
        current_user.id, task_id
    )


@router.get("/task/{task_id}/all", response_model=list[SolutionResponse])
async def get_all_solutions_for_task(
    task_id: int, current_user: TeacherOrAdmin, db: DbSession
) -> list[SolutionResponse]:
    students = (
        None
        if current_user.role == "admin"
        else await ClassRepository(db).student_ids(current_user.id)
    )
    return await get_solution_service(db).get_all_for_task(task_id, students)


@router.get("/files/{file_id}")
async def download_file(
    file_id: int, current_user: CurrentUser, db: DbSession
) -> FileResponse:
    record = await SolutionRepository(db).get_file(file_id)
    missing = HTTPException(404, "Файл не найден")
    if not record:
        raise missing
    filename, owner = record
    if current_user.id != owner and current_user.role != "admin":
        if (
            current_user.role != "teacher"
            or owner
            not in await ClassRepository(db).student_ids(current_user.id)
        ):
            raise missing
    path = attachment_path(filename)
    if path is None or not path.is_file():
        raise missing
    return FileResponse(
        path,
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
        },
    )


@router.post("/upload/{solution_id}")
async def upload_file(
    solution_id: int,
    file: UploadFile,
    current_user: CurrentUser,
    db: DbSession,
) -> UploadResponse:
    return await get_solution_service(db).upload_file(
        solution_id, current_user.id, file
    )


@router.delete("/{solution_id}")
async def delete_solution(
    solution_id: int, current_user: CurrentUser, db: DbSession
) -> dict[str, bool]:
    await get_solution_service(db).delete(solution_id, current_user.id)
    return {"ok": True}
