"""
routers/suppliers.py - CRUD endpoints for suppliers.

Why: each product comes from a supplier, so we need to manage their contact
details. Same safety rule as categories: a supplier that still supplies
products cannot be deleted (400).
"""
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db

router = APIRouter(prefix="/suppliers", tags=["Suppliers"])

NOT_FOUND = {404: {"model": schemas.Message, "description": "Supplier not found"}}


def get_supplier_or_404(db: Session, shop_id: int, supplier_id: int) -> models.Supplier:
    """Only finds records of the caller's own shop; another shop's id is a 404."""
    supplier = db.query(models.Supplier).filter(models.Supplier.id == supplier_id,
                                            models.Supplier.shop_id == shop_id).first()
    if not supplier:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Supplier {supplier_id} not found.")
    return supplier


@router.get("", response_model=list[schemas.SupplierOut], summary="List suppliers",
            description="Returns suppliers ordered by name, with how many products each one supplies.")
def list_suppliers(skip: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=500),
                   db: Session = Depends(get_db),
                    user: models.User = Depends(get_current_user)):
    return (db.query(models.Supplier).filter(models.Supplier.shop_id == user.shop_id)
            .order_by(models.Supplier.name).offset(skip).limit(limit).all())


@router.get("/{supplier_id}", response_model=schemas.SupplierOut, summary="Get one supplier",
            description="Returns a single supplier by id.", responses=NOT_FOUND)
def get_supplier(supplier_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return get_supplier_or_404(db, user.shop_id, supplier_id)


@router.post("", response_model=schemas.SupplierOut, status_code=status.HTTP_201_CREATED,
             summary="Create a supplier", description="Requires a JWT.")
def create_supplier(data: schemas.SupplierCreate, db: Session = Depends(get_db),
                    user: models.User = Depends(get_current_user)):
    supplier = models.Supplier(**data.model_dump(), shop_id=user.shop_id)
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.put("/{supplier_id}", response_model=schemas.SupplierOut, summary="Update a supplier",
            description="Requires a JWT. Only the fields you send are changed.", responses=NOT_FOUND)
def update_supplier(supplier_id: int, data: schemas.SupplierUpdate, db: Session = Depends(get_db),
                    user: models.User = Depends(get_current_user)):
    supplier = get_supplier_or_404(db, user.shop_id, supplier_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(supplier, field, value)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a supplier",
               description="Requires a JWT. Refused with 400 if any product still comes from this supplier.",
               responses={**NOT_FOUND, 400: {"model": schemas.Message, "description": "Supplier still has products"}})
def delete_supplier(supplier_id: int, db: Session = Depends(get_db),
                    user: models.User = Depends(get_current_user)):
    supplier = get_supplier_or_404(db, user.shop_id, supplier_id)
    if supplier.products:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot delete '{supplier.name}': it still supplies {len(supplier.products)} product(s).",
        )
    db.delete(supplier)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
