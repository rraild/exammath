from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class ClassCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: Optional[str] = None


class ClassAddMember(BaseModel):
    user_id: int
    role: Literal["student", "teacher"] = "student"


class ClassMemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    username: str
    email: str | None = None
    role: str
    full_name: Optional[str] = None


class ClassResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    created_by: int
    created_at: datetime
    members: list[ClassMemberResponse] = Field(default_factory=list)


class ClassMemberDetail(BaseModel):
    id: int
    username: str
    full_name: Optional[str] = None
    role: str


class ClassAssignmentResponse(BaseModel):
    variant_id: int
    title: str
    created_at: datetime
    deadline: Optional[datetime] = None


class ClassDetailResponse(BaseModel):
    id: int
    name: str
    members: list[ClassMemberDetail]
    assignments: list[ClassAssignmentResponse]
