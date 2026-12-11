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
from collections import Counter
from datetime import datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app import models
from app.services import alert_service


def lock_product(db: Session, shop_id: int, product_id: int) -> models.Product:
    product = (db.query(models.Product)
               .filter(models.Product.id == product_id, models.Product.shop_id == shop_id)
               .with_for_update().first())
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Product {product_id} not found.")
    return product


def record_movement(db: Session, product_id: int, movement_type: str, quantity: int,
                    note: str | None, user: models.User):
    """Apply an IN or OUT movement. Returns (movement, product, alert_created)."""
    product = lock_product(db, user.shop_id, product_id)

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


def checkout(db: Session, lines: list[tuple[int, int]], user: models.User, payment_method: str,
             amount_tendered: float | None, note: str | None) -> dict:
    """Point-of-sale checkout: sell every line of a cart in ONE transaction.

    Rules:
      * the same product appearing twice in the cart is merged into one line;
      * all product rows are locked (in id order, so two tills cannot deadlock);
      * if ANY line asks for more than is in stock, nothing is sold (400);
      * cash payments must cover the total; the change is returned;
      * every line becomes an OUT movement and runs the low-stock rule.
    """
    wanted = Counter()
    for product_id, quantity in lines:
        wanted[product_id] += quantity

    products = {p.id: p for p in (db.query(models.Product)
                                  .filter(models.Product.id.in_(wanted),
                                          models.Product.shop_id == user.shop_id)
                                  .order_by(models.Product.id).with_for_update().all())}
    missing = sorted(set(wanted) - set(products))
    if missing:
        db.rollback()
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Product(s) not found: {missing}.")

    short = [f"{products[pid].name} (requested {qty}, only {products[pid].quantity} in stock)"
             for pid, qty in wanted.items() if qty > products[pid].quantity]
    if short:
        db.rollback()
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            detail="Not enough stock, nothing was sold: " + "; ".join(short) + ".")

    total = round(sum(float(products[pid].sale_price) * qty for pid, qty in wanted.items()), 2)
    change = None
    if payment_method == "cash":
        if amount_tendered is None or amount_tendered + 1e-9 < total:
            db.rollback()
            raise HTTPException(status.HTTP_400_BAD_REQUEST,
                                detail=f"Cash received must be at least the total of Rs {total:,.2f}.")
        change = round(amount_tendered - total, 2)

    now = datetime.now()
    receipt_no = f"POS-{now:%Y%m%d-%H%M%S}{now.microsecond // 1000:03d}-{user.id}"
    movement_note = f"{receipt_no}" + (f" ({note})" if note else "")
    receipt_lines, alerts = [], []
    for pid, qty in wanted.items():
        product = products[pid]
        product.quantity -= qty
        db.add(models.StockMovement(product_id=pid, movement_type="OUT", quantity=qty,
                                    note=movement_note[:255], user_id=user.id))
        if alert_service.check_product_stock(db, product):
            alerts.append(product.name)
        receipt_lines.append({
            "product_id": pid, "sku": product.sku, "name": product.name, "quantity": qty,
            "unit_price": float(product.sale_price),
            "line_total": round(float(product.sale_price) * qty, 2),
            "remaining_stock": product.quantity,
        })
    db.commit()

    return {
        "receipt_no": receipt_no, "created_at": now, "cashier": user.name, "items": receipt_lines,
        "total_units": sum(wanted.values()), "total": total, "payment_method": payment_method,
        "amount_tendered": amount_tendered if payment_method == "cash" else None, "change": change,
        "low_stock_alerts": alerts,
    }
