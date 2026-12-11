"""
services/forecast_service.py - Demand forecasting with the trained ML model.

Why: the model (ml/demand_model.pkl) is trained offline by ml/train_model.py.
This service loads it ONCE when the API starts (loading on every request
would be slow), builds the same features the model was trained on from the
sales history in MySQL, and turns predictions into reorder suggestions.

Features (must match ml/train_model.py exactly):
    product_id, month_number, lag_1, lag_2, rolling_mean_3, sale_price
"""
import json
from datetime import date
from pathlib import Path

import joblib
import pandas as pd
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app import models

ML_DIR = Path(__file__).resolve().parents[2] / "ml"
MODEL_PATH = ML_DIR / "demand_model.pkl"
METRICS_PATH = ML_DIR / "metrics.json"
FEATURES = ["product_id", "month_number", "lag_1", "lag_2", "rolling_mean_3", "sale_price"]

_model = None  # filled by load_model() at startup


def load_model() -> bool:
    """Load the saved pipeline into memory. Returns False if the file is missing."""
    global _model
    if MODEL_PATH.exists():
        _model = joblib.load(MODEL_PATH)
        return True
    _model = None
    return False


def get_model():
    """Return the model or a friendly 503 if it has not been trained yet."""
    if _model is None and not load_model():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Forecast model is not available yet. Run: python ml/generate_data.py "
                   "then python ml/train_model.py, and restart the API.",
        )
    return _model


def predict_rows(rows: list[dict]) -> list[int]:
    """Run the model on feature rows. Demand cannot be negative, so clip at 0."""
    frame = pd.DataFrame(rows, columns=FEATURES)
    return [max(0, int(round(value))) for value in get_model().predict(frame)]


# ------------------------------------------------------------- date helpers
def shift_month(first_day: date, months: int) -> date:
    index = first_day.year * 12 + (first_day.month - 1) + months
    return date(index // 12, index % 12 + 1, 1)


def forecast_window(today: date | None = None) -> tuple[date, list[date]]:
    """The month we predict = the current month (it is not finished yet),
    using the 3 complete months before it as history."""
    current = (today or date.today()).replace(day=1)
    history = [shift_month(current, -k) for k in (1, 2, 3)]  # lag_1, lag_2, lag_3
    return current, history


def monthly_sales(db: Session, start: date, end: date, product_id: int | None = None) -> dict[tuple[int, str], int]:
    """{(product_id, 'YYYY-MM'): units sold} for OUT movements in [start, end)."""
    M = models.StockMovement
    month_key = func.date_format(M.created_at, "%Y-%m")
    query = (db.query(M.product_id, month_key.label("month"), func.sum(M.quantity).label("units"))
             .filter(M.movement_type == "OUT", M.created_at >= start, M.created_at < end))
    if product_id:
        query = query.filter(M.product_id == product_id)
    rows = query.group_by(M.product_id, month_key).all()
    return {(r.product_id, r.month): int(r.units) for r in rows}


def build_features(product: models.Product, sales: dict, target: date, history: list[date]) -> dict:
    lags = [sales.get((product.id, m.strftime("%Y-%m")), 0) for m in history]
    return {
        "product_id": product.id,
        "month_number": target.month,
        "lag_1": float(lags[0]),
        "lag_2": float(lags[1]),
        "rolling_mean_3": round(sum(lags) / 3, 2),
        "sale_price": float(product.sale_price),
    }


# ------------------------------------------------------------- public API
def forecast_product(db: Session, shop_id: int, product_id: int) -> dict:
    product = (db.query(models.Product)
               .filter(models.Product.id == product_id, models.Product.shop_id == shop_id).first())
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Product {product_id} not found.")
    target, history = forecast_window()
    # 12 complete months of this product's sales: 3 feed the model, all 12 feed the chart.
    year_ago = shift_month(target, -12)
    sales = monthly_sales(db, year_ago, target, product_id=product.id)
    features = build_features(product, sales, target, history)
    months = [shift_month(target, -k).strftime("%Y-%m") for k in range(12, 0, -1)]
    return {"product_id": product.id, "sku": product.sku, "name": product.name,
            "forecast_month": target.strftime("%Y-%m"), "features": features,
            "predicted_demand": predict_rows([features])[0], "model": "LinearRegression",
            "history": [{"month": m, "units": sales.get((product.id, m), 0)} for m in months]}


def reorder_suggestions(db: Session, shop_id: int, only_needed: bool = False) -> list[dict]:
    """suggested_order = max(0, predicted_demand + reorder_level - current_quantity).

    In words: order enough to cover next month's demand AND still keep the
    safety stock (reorder level) on the shelf afterwards.
    """
    products = (db.query(models.Product).filter(models.Product.shop_id == shop_id)
                .order_by(models.Product.id).all())
    if not products:
        return []
    target, history = forecast_window()
    sales = monthly_sales(db, history[-1], target)
    predictions = predict_rows([build_features(p, sales, target, history) for p in products])

    suggestions = []
    for product, demand in zip(products, predictions):
        order = max(0, demand + product.reorder_level - product.quantity)
        if only_needed and order == 0:
            continue
        suggestions.append({
            "product_id": product.id, "sku": product.sku, "name": product.name,
            "current_quantity": product.quantity, "reorder_level": product.reorder_level,
            "predicted_demand": demand, "suggested_order": order,
            "estimated_cost": round(order * float(product.cost_price), 2),
        })
    return sorted(suggestions, key=lambda s: s["suggested_order"], reverse=True)


def read_metrics() -> dict:
    if not METRICS_PATH.exists():
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE,
                            detail="No metrics yet. Run python ml/train_model.py first.")
    return json.loads(METRICS_PATH.read_text())
