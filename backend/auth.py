from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
import bcrypt
from fastapi import Cookie, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jwt import InvalidTokenError, decode, encode
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.core.config import SECRET_KEY
from backend.database import get_db
from backend.domain.models import User

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

password_hasher = PasswordHasher()
oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login", auto_error=False
)


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    # Accounts registered before the Argon2 migration use bcrypt.
    try:
        if hashed.startswith(("$2a$", "$2b$", "$2y$")):
            return bcrypt.checkpw(plain.encode()[:72], hashed.encode())
        return password_hasher.verify(hashed, plain)
    except (InvalidHashError, VerificationError, ValueError):
        return False


def create_access_token(data: dict[str, Any]) -> str:
    to_encode: dict[str, Any] = data.copy()
    to_encode["sub"] = str(to_encode["sub"])
    expire = datetime.now(timezone.utc) + timedelta(
        days=ACCESS_TOKEN_EXPIRE_DAYS
    )
    to_encode["exp"] = expire
    to_encode.setdefault("token_version", 0)
    return encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


async def get_current_user(
    db: Annotated[AsyncSession, Depends(get_db)],
    bearer_token: Annotated[str | None, Depends(oauth2_scheme)] = None,
    access_token: Annotated[str | None, Cookie()] = None,
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Не удалось проверить токен",
        headers={"WWW-Authenticate": "Bearer"},
    )

    token = bearer_token or access_token

    if not token:
        raise credentials_exception

    try:
        payload = decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM],
            options={"require": ["sub", "exp", "token_version"]},
        )
        user_id = int(payload["sub"])
        token_version = payload["token_version"]
        if not 0 < user_id <= 2**31 - 1 or type(token_version) is not int:
            raise credentials_exception
    except (InvalidTokenError, TypeError, ValueError) as exc:
        raise credentials_exception from exc

    user = await db.scalar(select(User).where(User.id == user_id))
    if user is None or user.token_version != token_version:
        raise credentials_exception

    return user


def require_role(*roles: str) -> Callable[..., Any]:
    async def role_checker(
        current_user: Annotated[User, Depends(get_current_user)],
    ) -> User:
        if current_user.role not in roles:
            raise HTTPException(status_code=403, detail="Недостаточно прав")
        return current_user

    return role_checker
