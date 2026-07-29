from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.database import get_db, DBUser
from app.core.auth_utils import (
    hash_password,
    verify_password,
    create_access_token
)
from app.api.history import log_history


router = APIRouter()


class AuthRequest(BaseModel):
    username: str
    password: str



# ===============================
# REGISTER
# ===============================

@router.post("/register")
def register_user(
    req: AuthRequest,
    db: Session = Depends(get_db)
):

    username = req.username.strip()


    if len(username) < 3:
        raise HTTPException(
            status_code=400,
            detail="Username must contain minimum 3 characters."
        )


    if len(req.password) < 6:
        raise HTTPException(
            status_code=400,
            detail="Password must contain minimum 6 characters."
        )


    existing = (
        db.query(DBUser)
        .filter(DBUser.username == username)
        .first()
    )


    if existing:
        raise HTTPException(
            status_code=400,
            detail="Username already exists."
        )


    hashed = hash_password(req.password)


    new_user = DBUser(
        username=username,
        hashed_password=hashed
    )


    db.add(new_user)
    db.commit()
    db.refresh(new_user)



    token = create_access_token(
        {
            "sub": username,
            "id": new_user.id
        }
    )


    return {

        "success": True,

        "message": "Registration successful",

        "token": token,

        "user": {

            "id": new_user.id,

            "username": new_user.username,

            "createdAt": new_user.created_at.isoformat() if new_user.created_at else None

        }

    }





# ===============================
# LOGIN
# ===============================

@router.post("/login")
def login_user(
    req: AuthRequest,
    db: Session = Depends(get_db)
):


    username = req.username.strip()



    user = (
        db.query(DBUser)
        .filter(DBUser.username == username)
        .first()
    )


    if not user:

        raise HTTPException(
            status_code=401,
            detail="Invalid username or password."
        )


    if not verify_password(
        req.password,
        user.hashed_password
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid username or password."
        )



    token = create_access_token(
        {
            "sub": username,
            "id": user.id
        }
    )


    log_history(
        db,
        action="Login",
        description=f"{user.username} logged in",
        type="auth",
        status="Success",
        user_id=user.id
    )


    return {

        "success": True,

        "message": "Login successful",

        "token": token,

        "user": {

            "id": user.id,

            "username": user.username,

            "createdAt": user.created_at.isoformat() if user.created_at else None

        }

    }