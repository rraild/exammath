from backend.repositories.user_repo import UserRepository
from backend.schemas.stats import HistoryItem, TypeStatItem, UserStatsResponse


class StatsService:
    def __init__(self, user_repo: UserRepository) -> None:
        self._users = user_repo

    async def get_user_stats(self, user_id: int) -> UserStatsResponse:
        stats = await self._users.get_stats(user_id)
        if not stats:
            return UserStatsResponse()

        accuracy = 0.0
        if stats.total_attempts > 0:
            accuracy = round(
                stats.correct_attempts / stats.total_attempts * 100, 1
            )

        return UserStatsResponse(
            total_attempts=stats.total_attempts,
            correct_attempts=stats.correct_attempts,
            tasks_solved=stats.tasks_solved,
            accuracy=accuracy,
            streak_current=stats.streak_current,
            streak_max=stats.streak_max,
            last_activity=stats.last_activity,
            stats_by_type=stats.stats_by_type or {},
        )

    async def get_type_stats(self, user_id: int) -> list[TypeStatItem]:
        stats = await self._users.get_stats(user_id)
        if not stats or not stats.stats_by_type:
            return []

        items: list[TypeStatItem] = []
        for key, val in stats.stats_by_type.items():
            attempts = val.get("attempts", 0)
            correct = val.get("correct", 0)
            success_rate = (
                round(correct / attempts * 100, 1) if attempts > 0 else 0.0
            )
            items.append(
                TypeStatItem(
                    task_type=int(key),
                    attempts=attempts,
                    correct=correct,
                    success_rate=success_rate,
                )
            )
        return sorted(items, key=lambda x: x.task_type)

    async def get_history(self, user_id: int) -> list[HistoryItem]:
        solutions = await self._users.history(user_id)
        return [
            HistoryItem.model_validate(s, from_attributes=True)
            for s in solutions
        ]
