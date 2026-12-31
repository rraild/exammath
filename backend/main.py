from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import os
from typing import Any, cast

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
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
from backend.core.config import (
    CORS_ORIGINS,
    IS_PROD,
    TURNSTILE_SECRET,
    UPLOAD_DIR,
)
from backend.database import engine, init_db


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    if IS_PROD and not TURNSTILE_SECRET:
        raise RuntimeError("TURNSTILE_SECRET_KEY must be set in production")
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    await init_db()
    try:
        yield
    finally:
        await engine.dispose()


app = FastAPI(
    title="ExamMath API", lifespan=lifespan, docs_url=None, redoc_url=None
)


@app.exception_handler(RequestValidationError)
async def validation_error(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    # Pydantic error input and context can contain passwords and captcha tokens.
    details = [
        {key: error[key] for key in ("loc", "msg", "type")}
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": details})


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
