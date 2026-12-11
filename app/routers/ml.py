"""
routers/ml.py - AI demand forecasting endpoints.

Why: exposes the trained Linear Regression model over HTTP so the React
Reports page (and Swagger) can ask "how many units will we sell next
month?" and "how much should we reorder?".
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db
from app.services import forecast_service

router = APIRouter(prefix="/ml", tags=["ML"])

UNAVAILABLE = {503: {"model": schemas.Message, "description": "Model file missing - train it first"}}


@router.post("/predict", response_model=schemas.PredictResponse, summary="Predict demand from features",
             description="Give the model the features yourself and get the predicted units for that month. "
                         "Useful for 'what if' questions in Swagger.", responses=UNAVAILABLE)
def predict(data: schemas.PredictRequest, _user: models.User = Depends(get_current_user)):
    features = data.model_dump()
    return {"product_id": data.product_id, "predicted_demand": forecast_service.predict_rows([features])[0],
            "model": "LinearRegression"}


@router.get("/forecast/{product_id}", response_model=schemas.ForecastOut, summary="Forecast one product",
            description="Builds the features automatically from the last 3 complete months of sales in MySQL "
                        "and predicts the current (unfinished) month.",
            responses={**UNAVAILABLE, 404: {"model": schemas.Message, "description": "Product not found"}})
def forecast(product_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return forecast_service.forecast_product(db, user.shop_id, product_id)


@router.get("/reorder-suggestions", response_model=list[schemas.ReorderSuggestion],
            summary="Reorder suggestions",
            description="For every product: suggested_order = max(0, predicted_demand + reorder_level - "
                        "current_quantity). Sorted by suggested_order, largest first.", responses=UNAVAILABLE)
def reorder_suggestions(only_needed: bool = Query(False, description="Hide products that need no order"),
                        db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return forecast_service.reorder_suggestions(db, user.shop_id, only_needed)


@router.get("/metrics", response_model=schemas.MetricsOut, summary="Model evaluation metrics",
            description="MAE, RMSE and R-squared measured on the last 2 months (held-out test set).",
            responses=UNAVAILABLE)
def metrics(_user: models.User = Depends(get_current_user)):
    return forecast_service.read_metrics()
