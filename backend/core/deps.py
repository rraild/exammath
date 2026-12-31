from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from backend.auth import get_current_user, require_role
from backend.database import get_db
from backend.domain.models.user import User
from backend.repositories.class_repo import ClassRepository
from backend.repositories.solution_repo import SolutionRepository
from backend.repositories.task_repo import TaskRepository
from backend.repositories.user_repo import UserRepository
from backend.repositories.variant_repo import VariantRepository
from backend.services.class_service import ClassService
from backend.services.solution_service import SolutionService
from backend.services.stats_service import StatsService
from backend.services.variant_service import VariantService

DbSession = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
AdminUser = Annotated[User, Depends(require_role("admin"))]
TeacherOrAdmin = Annotated[User, Depends(require_role("admin", "teacher"))]


def get_class_service(db: DbSession) -> ClassService:
    return ClassService(
        class_repo=ClassRepository(db), user_repo=UserRepository(db)
    )


def get_variant_service(db: DbSession) -> VariantService:
    return VariantService(
        class_repo=ClassRepository(db),
        variant_repo=VariantRepository(db),
        task_repo=TaskRepository(db),
        solution_repo=SolutionRepository(db),
    )


def get_solution_service(db: DbSession) -> SolutionService:
    return SolutionService(
        solution_repo=SolutionRepository(db),
        task_repo=TaskRepository(db),
        user_repo=UserRepository(db),
    )


def get_stats_service(db: DbSession) -> StatsService:
    return StatsService(user_repo=UserRepository(db))
