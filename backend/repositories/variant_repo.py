from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.domain.models.variant import Variant, VariantItem


class VariantRepository:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def get_by_id(self, variant_id: int) -> Variant | None:
        return await self._db.get(Variant, variant_id)

    async def get_all(self) -> list[Variant]:
        return list(await self._db.scalars(select(Variant)))

    async def get_by_creator(self, user_id: int) -> list[Variant]:
        query = select(Variant).where(Variant.created_by == user_id)
        return list(await self._db.scalars(query))

    async def get_visible(
        self, class_ids: list[int], user_id: int
    ) -> list[Variant]:
        query = select(Variant).where(
            Variant.is_public.is_(True)
            | Variant.class_id.in_(class_ids)
            | (Variant.created_by == user_id)
        )
        return list(await self._db.scalars(query))

    async def create(
        self,
        title: str,
        description: str | None,
        created_by: int,
        class_id: int | None,
        is_public: bool,
        task_ids: list[int],
    ) -> Variant:
        variant = Variant(
            title=title,
            description=description,
            created_by=created_by,
            class_id=class_id,
            is_public=is_public,
        )
        self._db.add(variant)
        await self._db.flush()

        for i, task_id in enumerate(task_ids):
            self._db.add(
                VariantItem(variant_id=variant.id, task_id=task_id, position=i)
            )

        await self._db.commit()
        await self._db.refresh(variant)
        return variant

    async def update(
        self,
        variant: Variant,
        *,
        title: str | None = None,
        description: str | None = None,
        class_id: int | None,
        is_public: bool | None = None,
        task_ids: list[int] | None = None,
    ) -> Variant:
        if title is not None:
            variant.title = title
        if description is not None:
            variant.description = description
        variant.class_id = class_id
        if is_public is not None:
            variant.is_public = is_public

        if task_ids is not None:
            items_result = await self._db.execute(
                select(VariantItem).where(VariantItem.variant_id == variant.id)
            )
            for item in items_result.scalars().all():
                await self._db.delete(item)

            for i, task_id in enumerate(task_ids):
                self._db.add(
                    VariantItem(
                        variant_id=variant.id, task_id=task_id, position=i
                    )
                )

        await self._db.commit()
        await self._db.refresh(variant)
        return variant

    async def delete(self, variant: Variant) -> None:
        items_result = await self._db.execute(
            select(VariantItem).where(VariantItem.variant_id == variant.id)
        )
        for item in items_result.scalars().all():
            await self._db.delete(item)
        await self._db.delete(variant)
        await self._db.commit()
