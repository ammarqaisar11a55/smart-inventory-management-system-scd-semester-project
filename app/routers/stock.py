"""
routers/stock.py - Stock-in, stock-out and movement history.

Why: quantities should never be edited "silently". Every change goes
through these endpoints so it is recorded in stock_movements (who, what,
when), which is also the data source for analytics and the ML model.
"""
from datetime import date, datetime, time
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db
from app.services import stock_service

router = APIRouter(prefix="/stock", tags=["Stock"])


def to_result(movement, product, alert_created) -> dict:
    return {"movement": movement, "product": product, "alert_created": alert_created}


@router.post("/in", response_model=schemas.StockChangeResult, status_code=status.HTTP_201_CREATED,
             summary="Stock in (receive goods)",
             description="Requires a JWT. Adds units to a product and records an IN movement.",
             responses={404: {"model": schemas.Message, "description": "Product not found"}})
def stock_in(data: schemas.StockChange, db: Session = Depends(get_db),
             user: models.User = Depends(get_current_user)):
    return to_result(*stock_service.record_movement(db, data.product_id, "IN", data.quantity, data.note, user))


@router.post("/out", response_model=schemas.StockChangeResult, status_code=status.HTTP_201_CREATED,
             summary="Stock out (sale / issue)",
             description="Requires a JWT. Removes units and records an OUT movement. **Rejected with 400 "
                         "if there is not enough stock.** Creates a low-stock alert when quantity drops to "
                         "or below the reorder level.",
             responses={400: {"model": schemas.Message, "description": "Not enough stock"},
                        404: {"model": schemas.Message, "description": "Product not found"}})
def stock_out(data: schemas.StockChange, db: Session = Depends(get_db),
              user: models.User = Depends(get_current_user)):
    return to_result(*stock_service.record_movement(db, data.product_id, "OUT", data.quantity, data.note, user))


@router.get("/movements", response_model=list[schemas.StockMovementOut], summary="Movement history",
            description="Newest first. Optional filters: `product_id`, `type` (IN/OUT), and a date range "
                        "`from` / `to` (YYYY-MM-DD, both inclusive).")
def list_movements(
    product_id: int | None = Query(None, gt=0),
    movement_type: Literal["IN", "OUT"] | None = Query(None, alias="type"),
    date_from: date | None = Query(None, alias="from"),
    date_to: date | None = Query(None, alias="to"),
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=1000),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="'from' date must be before 'to' date.")
    # Movements belong to a shop through their product.
    query = (db.query(models.StockMovement)
             .join(models.Product, models.Product.id == models.StockMovement.product_id)
             .filter(models.Product.shop_id == user.shop_id)
             .options(joinedload(models.StockMovement.product), joinedload(models.StockMovement.user)))
    if product_id:
        query = query.filter(models.StockMovement.product_id == product_id)
    if movement_type:
        query = query.filter(models.StockMovement.movement_type == movement_type)
    if date_from:
        query = query.filter(models.StockMovement.created_at >= datetime.combine(date_from, time.min))
    if date_to:
        query = query.filter(models.StockMovement.created_at <= datetime.combine(date_to, time.max))
    return (query.order_by(models.StockMovement.created_at.desc(), models.StockMovement.id.desc())
            .offset(skip).limit(limit).all())
