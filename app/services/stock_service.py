"""
services/stock_service.py - Stock-in / stock-out business logic.

Why: changing stock is more than "quantity += n". We must
    * lock the product row so two people selling at the same moment cannot
      both take the last unit (SELECT ... FOR UPDATE),
    * refuse a stock-out that would make quantity negative,
    * record a movement row for history and analytics,
    * run the low-stock alert check,
and do all of it in ONE transaction so it either fully happens or not at all.
"""
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.services import alert_service


def lock_product(db: Session, product_id: int) -> models.Product:
    product = (db.query(models.Product).filter(models.Product.id == product_id)
               .with_for_update().first())
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Product {product_id} not found.")
    return product


def record_movement(db: Session, product_id: int, movement_type: str, quantity: int,
                    note: str | None, user: models.User):
    """Apply an IN or OUT movement. Returns (movement, product, alert_created)."""
    product = lock_product(db, product_id)

    if movement_type == "OUT":
        if quantity > product.quantity:
            db.rollback()  # release the row lock
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                detail=f"Not enough stock for {product.name}: requested {quantity}, "
                       f"only {product.quantity} available.",
            )
        product.quantity -= quantity
    else:
        product.quantity += quantity

    movement = models.StockMovement(product_id=product.id, movement_type=movement_type,
                                    quantity=quantity, note=note, user_id=user.id)
    db.add(movement)
    db.flush()  # assigns movement.id before we check alerts

    # Requirement: after every OUT, call the alert service. We also call it after
    # IN, so a delivery automatically closes an open low-stock alert.
    alert_created = alert_service.check_product_stock(db, product)

    db.commit()
    db.refresh(movement)
    db.refresh(product)
    return movement, product, alert_created
