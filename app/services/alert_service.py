"""
services/alert_service.py - Low-stock notification logic.

Why a separate service: the rule "warn when stock is low" is business logic
that several places need (stock-out, product edits, a manual scan). Keeping
it here means the rule lives in exactly one place.

Rules:
    1. If quantity <= reorder_level and there is NO unread alert for that
       product yet, create one (no duplicate unread alerts).
    2. If stock goes back above reorder_level (e.g. after a delivery), any
       unread alert for that product is marked as read automatically,
       because the problem has been solved.
"""
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models


def build_message(product: models.Product) -> str:
    if product.quantity == 0:
        return f"{product.name} ({product.sku}) is OUT OF STOCK. Reorder level is {product.reorder_level}."
    return (f"{product.name} ({product.sku}) is low on stock: {product.quantity} left, "
            f"reorder level is {product.reorder_level}.")


def has_unread_alert(db: Session, product_id: int) -> bool:
    return db.query(models.Alert).filter(
        models.Alert.product_id == product_id, models.Alert.is_read.is_(False)
    ).first() is not None


def check_product_stock(db: Session, product: models.Product) -> bool:
    """Apply the alert rules to one product. Returns True if a new alert was created.

    The caller is responsible for db.commit(), so the alert is saved in the
    same transaction as the stock change that caused it.
    """
    if product.quantity <= product.reorder_level:
        if has_unread_alert(db, product.id):
            return False
        db.add(models.Alert(product_id=product.id, message=build_message(product)))
        return True

    # Stock is healthy again: close any open alert for this product.
    db.query(models.Alert).filter(
        models.Alert.product_id == product.id, models.Alert.is_read.is_(False)
    ).update({models.Alert.is_read: True}, synchronize_session=False)
    return False


def scan_all_products(db: Session) -> int:
    """Check every product (useful after importing data). Returns alerts created."""
    created = sum(check_product_stock(db, p) for p in db.query(models.Product).all())
    db.commit()
    return created


def list_unread(db: Session) -> list[models.Alert]:
    return (db.query(models.Alert).filter(models.Alert.is_read.is_(False))
            .order_by(models.Alert.created_at.desc(), models.Alert.id.desc()).all())


def count_unread(db: Session) -> int:
    return db.query(func.count(models.Alert.id)).filter(models.Alert.is_read.is_(False)).scalar() or 0
