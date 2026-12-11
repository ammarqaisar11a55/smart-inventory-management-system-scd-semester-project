"""
services/product_service.py - Search & filter logic for products.

Why: the search endpoint accepts many optional filters that can be combined
(text, category, supplier, price range, low stock, sorting). Building the
query step by step here keeps the router short and easy to read.
"""
from sqlalchemy import func, or_
from sqlalchemy.orm import Query, Session, joinedload

from app import models

# Maps the public sort_by names to real columns (also acts as a whitelist,
# so users cannot sort by arbitrary columns).
SORT_COLUMNS = {
    "name": models.Product.name,
    "price": models.Product.sale_price,
    "quantity": models.Product.quantity,
    "sku": models.Product.sku,
}


def search_products(
    db: Session,
    shop_id: int,
    q: str | None = None,
    category_id: int | None = None,
    supplier_id: int | None = None,
    min_price: float | None = None,
    max_price: float | None = None,
    low_stock: bool | None = None,
    sort_by: str = "name",
    order: str = "asc",
) -> Query:
    """Return a SQLAlchemy query with every requested filter applied (AND-ed together)."""
    query = db.query(models.Product).options(
        joinedload(models.Product.category), joinedload(models.Product.supplier)
    ).filter(models.Product.shop_id == shop_id)          # only this shop's products

    if q:
        # Lower-case both sides so the search ignores case on any collation
        # (TiDB, for example, defaults to the case-sensitive utf8mb4_bin).
        pattern = f"%{q.strip().lower()}%"
        query = query.filter(or_(func.lower(models.Product.name).like(pattern),
                                 func.lower(models.Product.sku).like(pattern)))
    if category_id:
        query = query.filter(models.Product.category_id == category_id)
    if supplier_id:
        query = query.filter(models.Product.supplier_id == supplier_id)
    if min_price is not None:
        query = query.filter(models.Product.sale_price >= min_price)
    if max_price is not None:
        query = query.filter(models.Product.sale_price <= max_price)
    if low_stock:
        query = query.filter(models.Product.quantity <= models.Product.reorder_level)

    column = SORT_COLUMNS.get(sort_by, models.Product.name)
    query = query.order_by(column.desc() if order == "desc" else column.asc(), models.Product.id)
    return query
