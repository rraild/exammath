from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import os
from typing import Any, cast

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from backend.api.routers import (
    admin,
    auth,
    classes,
    profile,
    solutions,
    tasks,
    teacher,
    variants,
)
from backend.api.routers.auth import limiter
from backend.core.config import CORS_ORIGINS, UPLOAD_DIR
from backend.database import init_db


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    await init_db()
    yield


app = FastAPI(
    title="ExamMath API", lifespan=lifespan, docs_url=None, redoc_url=None
)

app.state.limiter = limiter
app.add_exception_handler(
    RateLimitExceeded, cast(Any, _rate_limit_exceeded_handler)
)
app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

for router in [
    auth.router,
    tasks.router,
    solutions.router,
    variants.router,
    admin.router,
    profile.router,
    classes.router,
    teacher.router,
]:
    app.include_router(router)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
