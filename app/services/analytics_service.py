"""
services/analytics_service.py - Analytics and report calculations.

Why: owners need answers, not raw rows: "How much money is sitting on the
shelves?", "What sells best?", "What is not moving?". Each function below
runs ONE aggregate SQL query (SUM / COUNT / GROUP BY) inside MySQL, which is
much faster than loading every row into Python.

Every function takes the shop id, so a shop only ever sees its own numbers.
Note: OUT movements are treated as sales. Revenue = units x current sale_price.
"""
import csv
import io
from datetime import datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app import models
from app.services import alert_service

P = models.Product
M = models.StockMovement


def summary(db: Session, shop_id: int) -> dict:
    """KPI numbers for the dashboard cards."""
    row = db.query(
        func.count(P.id),
        func.coalesce(func.sum(P.quantity), 0),
        func.coalesce(func.sum(P.quantity * P.cost_price), 0),
        func.coalesce(func.sum(P.quantity * P.sale_price), 0),
        func.coalesce(func.sum(case((P.quantity <= P.reorder_level, 1), else_=0)), 0),
        func.coalesce(func.sum(case((P.quantity == 0, 1), else_=0)), 0),
    ).filter(P.shop_id == shop_id).one()
    unread = alert_service.count_unread(db, shop_id)
    return {
        "total_products": int(row[0]),
        "total_stock_units": int(row[1]),
        "total_stock_value": round(float(row[2]), 2),
        "total_retail_value": round(float(row[3]), 2),
        "low_stock_count": int(row[4]),
        "out_of_stock_count": int(row[5]),
        "unread_alerts": int(unread or 0),
        "total_categories": db.query(models.Category).filter(models.Category.shop_id == shop_id).count(),
        "total_suppliers": db.query(models.Supplier).filter(models.Supplier.shop_id == shop_id).count(),
    }


def top_selling(db: Session, shop_id: int, limit: int = 5, days: int = 30) -> list[dict]:
    """Products with the most units sold (OUT movements) in the last `days` days."""
    since = datetime.now() - timedelta(days=days)
    units = func.sum(M.quantity)
    rows = (db.query(P.id, P.sku, P.name, units.label("units"), (units * P.sale_price).label("revenue"))
            .join(M, M.product_id == P.id)
            .filter(P.shop_id == shop_id, M.movement_type == "OUT", M.created_at >= since)
            .group_by(P.id, P.sku, P.name, P.sale_price)
            .order_by(units.desc())
            .limit(limit).all())
    return [{"product_id": r.id, "sku": r.sku, "name": r.name, "units_sold": int(r.units),
             "revenue": round(float(r.revenue), 2)} for r in rows]


def slow_moving(db: Session, shop_id: int, days: int = 60, threshold: int = 10) -> list[dict]:
    """Products that sold `threshold` units or fewer in the last `days` days.

    A LEFT JOIN is used so products with NO sales at all are included (as 0).
    """
    since = datetime.now() - timedelta(days=days)
    sold = (db.query(M.product_id, func.sum(M.quantity).label("sold"))
            .filter(M.movement_type == "OUT", M.created_at >= since)
            .group_by(M.product_id).subquery())
    units_sold = func.coalesce(sold.c.sold, 0)
    rows = (db.query(P.id, P.sku, P.name, P.quantity, units_sold.label("units"),
                     (P.quantity * P.cost_price).label("value"))
            .outerjoin(sold, sold.c.product_id == P.id)
            .filter(P.shop_id == shop_id, units_sold <= threshold)
            .order_by(units_sold.asc(), (P.quantity * P.cost_price).desc())
            .all())
    return [{"product_id": r.id, "sku": r.sku, "name": r.name, "quantity": r.quantity,
             "units_sold": int(r.units), "stock_value": round(float(r.value), 2)} for r in rows]


def category_breakdown(db: Session, shop_id: int) -> list[dict]:
    """Stock value (quantity x cost_price) per category, largest first."""
    C = models.Category
    value = func.coalesce(func.sum(P.quantity * P.cost_price), 0)
    rows = (db.query(C.id, C.name, func.count(P.id).label("products"),
                     func.coalesce(func.sum(P.quantity), 0).label("units"), value.label("value"))
            .outerjoin(P, P.category_id == C.id)
            .filter(C.shop_id == shop_id)
            .group_by(C.id, C.name)
            .order_by(value.desc()).all())
    return [{"category_id": r.id, "category_name": r.name, "product_count": int(r.products),
             "total_units": int(r.units), "stock_value": round(float(r.value), 2)} for r in rows]


def daily_sales(db: Session, shop_id: int, days: int = 30, category_id: int | None = None) -> list[dict]:
    """Units sold and revenue per day for the last `days` days (oldest first).

    Days without any sale are included with 0, so a chart has no gaps.
    """
    start = (datetime.now() - timedelta(days=days - 1)).date()
    day = func.date(M.created_at)
    query = (db.query(day.label("day"), func.sum(M.quantity).label("units"),
                      func.sum(M.quantity * P.sale_price).label("revenue"))
             .join(P, P.id == M.product_id)
             .filter(P.shop_id == shop_id, M.movement_type == "OUT", M.created_at >= start))
    if category_id:
        query = query.filter(P.category_id == category_id)
    totals = {r.day: r for r in query.group_by(day).all()}
    result = []
    for offset in range(days):
        current = start + timedelta(days=offset)
        row = totals.get(current)
        result.append({"date": current.isoformat(), "units": int(row.units) if row else 0,
                       "revenue": round(float(row.revenue), 2) if row else 0.0})
    return result


def parse_month(month: str) -> tuple[datetime, datetime]:
    """Turn 'YYYY-MM' into [first day of month, first day of next month)."""
    try:
        start = datetime.strptime(month, "%Y-%m")
    except ValueError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="month must look like YYYY-MM, e.g. 2026-11.")
    end = (start + timedelta(days=32)).replace(day=1)
    return start, end


def monthly_sales(db: Session, shop_id: int, month: str) -> dict:
    """Units sold and revenue per product for one calendar month."""
    start, end = parse_month(month)
    units = func.sum(M.quantity)
    rows = (db.query(P.id, P.sku, P.name, units.label("units"), (units * P.sale_price).label("revenue"))
            .join(M, M.product_id == P.id)
            .filter(P.shop_id == shop_id, M.movement_type == "OUT", M.created_at >= start, M.created_at < end)
            .group_by(P.id, P.sku, P.name, P.sale_price)
            .order_by(units.desc()).all())
    items = [{"product_id": r.id, "sku": r.sku, "name": r.name, "units_sold": int(r.units),
              "revenue": round(float(r.revenue), 2)} for r in rows]
    return {
        "month": month,
        "total_units": sum(i["units_sold"] for i in items),
        "total_revenue": round(sum(i["revenue"] for i in items), 2),
        "items": items,
    }


def stock_report_csv(db: Session, shop_id: int) -> str:
    """Build the full stock report of one shop as CSV text (opens directly in Excel)."""
    products = db.query(P).filter(P.shop_id == shop_id).order_by(P.sku).all()
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["SKU", "Name", "Category", "Supplier", "Quantity", "Reorder Level",
                     "Cost Price (PKR)", "Sale Price (PKR)", "Stock Value (PKR)", "Status"])
    for p in products:
        status_text = "Out of stock" if p.quantity == 0 else ("Low stock" if p.is_low_stock else "OK")
        writer.writerow([p.sku, p.name, p.category_name, p.supplier_name, p.quantity, p.reorder_level,
                         f"{float(p.cost_price):.2f}", f"{float(p.sale_price):.2f}",
                         f"{p.quantity * float(p.cost_price):.2f}", status_text])
    return buffer.getvalue()
