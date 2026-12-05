"""
SlopeSense 2.0 Authentication Endpoints (/api/v2/auth/*)
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from services.auth_service import authenticate_user, create_access_token, get_current_user

router = APIRouter(prefix="/api/v2/auth", tags=["Authentication v2"])


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2)
    password: str = Field(..., min_length=4)


@router.post("/login")
def login(req: LoginRequest):
    user = authenticate_user(req.username, req.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )
    token = create_access_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@router.get("/me")
def get_me(user: dict = Depends(get_current_user)):
    return {"user": user}
