"""
routers/auth.py - Authentication endpoints (register, login, current user).

Why: every endpoint needs to know WHO is calling, and therefore WHICH SHOP's
inventory to use. Sign-up creates a new shop; login returns a JWT that the
React app and Swagger UI send back on each request.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import authenticate_user, create_access_token, get_current_user, hash_password
from app.database import get_db

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post(
    "/register",
    response_model=schemas.Token,
    status_code=status.HTTP_201_CREATED,
    summary="Sign up: create a shop and its owner account",
    description="Creates a new, empty shop and an owner account for it, then logs the owner in (returns a JWT). "
                "Every shop's inventory is completely separate. The password is stored as a bcrypt hash.",
    responses={409: {"model": schemas.Message, "description": "Email already registered"}},
)
def register(data: schemas.UserCreate, db: Session = Depends(get_db)):
    email = data.email.lower()
    if db.query(models.User).filter(models.User.email == email).first():
        raise HTTPException(status.HTTP_409_CONFLICT, detail=f"An account with {email} already exists. Log in instead.")
    shop = models.Shop(name=data.shop_name.strip())
    db.add(shop)
    db.flush()                                  # gives the shop its id
    user = models.User(name=data.name.strip(), email=email, password_hash=hash_password(data.password),
                       role="admin", shop_id=shop.id)
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"access_token": create_access_token(user), "token_type": "bearer", "user": user}


@router.post(
    "/login",
    response_model=schemas.Token,
    summary="Log in and receive a JWT",
    description=(
        "Send the email in the **username** field and the password in **password** "
        "(standard OAuth2 form). Returns a bearer token valid for JWT_EXPIRE_MINUTES."
    ),
    responses={401: {"model": schemas.Message, "description": "Wrong email or password"}},
)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = authenticate_user(db, form.username, form.password)
    if not user:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {"access_token": create_access_token(user), "token_type": "bearer", "user": user}


@router.get(
    "/me",
    response_model=schemas.UserOut,
    summary="Get the logged-in user",
    description="Returns the user that owns the JWT sent in the Authorization header.",
)
def me(current_user: models.User = Depends(get_current_user)):
    return current_user
