"""
routers/categories.py - CRUD endpoints for product categories.

Why: products are grouped by category (Grocery, Beverages, ...). The rules
are: names must be unique (409) and a category that still has products
cannot be deleted (400), so we never leave products pointing at nothing.
"""
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db

router = APIRouter(prefix="/categories", tags=["Categories"])

NOT_FOUND = {404: {"model": schemas.Message, "description": "Category not found"}}


def get_category_or_404(db: Session, category_id: int) -> models.Category:
    category = db.get(models.Category, category_id)
    if not category:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Category {category_id} not found.")
    return category


def ensure_unique_name(db: Session, name: str, exclude_id: int | None = None) -> None:
    query = db.query(models.Category).filter(models.Category.name == name)
    if exclude_id:
        query = query.filter(models.Category.id != exclude_id)
    if query.first():
        raise HTTPException(status.HTTP_409_CONFLICT, detail=f"A category named '{name}' already exists.")


@router.get("", response_model=list[schemas.CategoryOut], summary="List categories",
            description="Returns categories ordered by name, with how many products each one has.")
def list_categories(skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=500),
                    db: Session = Depends(get_db)):
    return db.query(models.Category).order_by(models.Category.name).offset(skip).limit(limit).all()


@router.get("/{category_id}", response_model=schemas.CategoryOut, summary="Get one category",
            description="Returns a single category by id.", responses=NOT_FOUND)
def get_category(category_id: int, db: Session = Depends(get_db)):
    return get_category_or_404(db, category_id)


@router.post("", response_model=schemas.CategoryOut, status_code=status.HTTP_201_CREATED,
             summary="Create a category", description="Requires a JWT. Category names must be unique.",
             responses={409: {"model": schemas.Message, "description": "Duplicate name"}})
def create_category(data: schemas.CategoryCreate, db: Session = Depends(get_db),
                    _user: models.User = Depends(get_current_user)):
    ensure_unique_name(db, data.name)
    category = models.Category(**data.model_dump())
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.put("/{category_id}", response_model=schemas.CategoryOut, summary="Update a category",
            description="Requires a JWT. Only the fields you send are changed.", responses=NOT_FOUND)
def update_category(category_id: int, data: schemas.CategoryUpdate, db: Session = Depends(get_db),
                    _user: models.User = Depends(get_current_user)):
    category = get_category_or_404(db, category_id)
    changes = data.model_dump(exclude_unset=True)
    if "name" in changes:
        ensure_unique_name(db, changes["name"], exclude_id=category_id)
    for field, value in changes.items():
        setattr(category, field, value)
    db.commit()
    db.refresh(category)
    return category


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a category",
               description="Requires a JWT. Refused with 400 if any product still uses this category.",
               responses={**NOT_FOUND, 400: {"model": schemas.Message, "description": "Category still has products"}})
def delete_category(category_id: int, db: Session = Depends(get_db),
                    _user: models.User = Depends(get_current_user)):
    category = get_category_or_404(db, category_id)
    if category.products:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot delete '{category.name}': it still has {len(category.products)} product(s). "
                   "Move or delete those products first.",
        )
    db.delete(category)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
