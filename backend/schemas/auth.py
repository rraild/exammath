from datetime import datetime
import re
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def validate_password_strength(password: str) -> str:
    if not re.search(r"[a-z]", password):
        raise ValueError("Password must contain at least one lowercase letter")
    return password


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=50, pattern=r"^\w+$")
    email: EmailStr = Field(max_length=100)
    password: str = Field(min_length=8, max_length=1024)
    turnstile_token: str | None = Field(None, max_length=2048)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        return validate_password_strength(v)


class LoginRequest(BaseModel):
    username: str
    password: str = Field(max_length=4096)
    turnstile_token: str | None = Field(None, max_length=2048)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    email: str
    role: str
    full_name: Optional[str] = None
    created_at: datetime


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=8, max_length=1024)

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, v: str) -> str:
        return validate_password_strength(v)


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, max_length=150)


class PublicUserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    role: str
    full_name: Optional[str] = None
    created_at: datetime


class StudentSummary(BaseModel):
    id: int
    username: str
    email: str
