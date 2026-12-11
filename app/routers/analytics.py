"""
routers/analytics.py - Analytics (JSON for charts) and Reports (CSV / monthly).

Why two routers in one file: they share the same service module, but
Swagger shows them under separate tags ("Analytics" and "Reports") so the
API documentation stays easy to browse.
"""
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db
from app.services import analytics_service

router = APIRouter(prefix="/analytics", tags=["Analytics"])
reports_router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/summary", response_model=schemas.SummaryOut, summary="Dashboard KPIs",
            description="Total products, total units, total stock value (sum of quantity x cost_price), "
                        "low-stock and out-of-stock counts, and unread alerts.")
def get_summary(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return analytics_service.summary(db, user.shop_id)


@router.get("/top-selling", response_model=list[schemas.TopSellingItem], summary="Top-selling products",
            description="Products ranked by units sold (OUT movements) in the last `days` days.")
def get_top_selling(limit: int = Query(5, ge=1, le=50), days: int = Query(30, ge=1, le=365),
                    db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return analytics_service.top_selling(db, user.shop_id, limit, days)


@router.get("/slow-moving", response_model=list[schemas.SlowMovingItem], summary="Slow-moving products",
            description="Products that sold `threshold` units or fewer in the last `days` days, "
                        "including products with no sales at all. Money tied up in these items is shown.")
def get_slow_moving(days: int = Query(60, ge=1, le=365), threshold: int = Query(10, ge=0),
                    db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return analytics_service.slow_moving(db, user.shop_id, days, threshold)


@router.get("/category-breakdown", response_model=list[schemas.CategoryBreakdownItem],
            summary="Stock value per category",
            description="Number of products, units and stock value (quantity x cost_price) per category.")
def get_category_breakdown(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return analytics_service.category_breakdown(db, user.shop_id)


@router.get("/daily-sales", response_model=list[schemas.DailySalesItem], summary="Units sold per day",
            description="Units sold and revenue for each of the last `days` days (oldest first, days with no "
                        "sales included as 0). Optional `category_id` limits it to one category.")
def get_daily_sales(days: int = Query(30, ge=1, le=365), category_id: int | None = Query(None, gt=0),
                    db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return analytics_service.daily_sales(db, user.shop_id, days, category_id)


@reports_router.get("/stock", summary="Download stock report",
                    description="Full stock list with value and status. `format=csv` (default) returns a "
                                "downloadable file that opens in Excel.",
                    response_class=Response,
                    responses={200: {"content": {"text/csv": {}}, "description": "CSV file"}})
def download_stock_report(format: Literal["csv"] = Query("csv"), db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    filename = f"stock_report_{date.today().isoformat()}.csv"
    # The UTF-8 BOM (﻿) makes Excel open the file with the right encoding.
    return Response(
        content="﻿" + analytics_service.stock_report_csv(db, user.shop_id),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@reports_router.get("/monthly-sales", response_model=schemas.MonthlySalesReport, summary="Monthly sales report",
                    description="Units sold and revenue per product for the given month (YYYY-MM).",
                    responses={400: {"model": schemas.Message, "description": "Bad month format"}})
def get_monthly_sales(month: str = Query(..., examples=["2026-11"], description="Month in YYYY-MM format"),
                      db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return analytics_service.monthly_sales(db, user.shop_id, month)
