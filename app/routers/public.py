"""
routers/public.py - The only data endpoint that needs no login.

Why: the public landing page shows a few live figures from the demo shop
(stock value, low-stock items, latest movements) so visitors can see the
product working. It is read-only and limited to the demo shop, so no
other shop's data can ever be reached from here.
"""
import os

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app import models, schemas
from app.database import get_db
from app.services import analytics_service, product_service

router = APIRouter(prefix="/public", tags=["Public"])

DEMO_SHOP_ID = int(os.getenv("DEMO_SHOP_ID", "1"))


@router.get("/demo-overview", response_model=schemas.DemoOverview, summary="Demo shop overview",
            description="No login needed. Read-only figures of the demo shop for the landing page: summary KPIs, "
                        "the three lowest-stock products and the three latest stock movements.")
def demo_overview(db: Session = Depends(get_db)):
    shop = db.get(models.Shop, DEMO_SHOP_ID)
    if not shop:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="The demo shop does not exist.")
    low = product_service.search_products(db, DEMO_SHOP_ID, low_stock=True, sort_by="quantity").limit(3).all()
    recent = (db.query(models.StockMovement)
              .join(models.Product, models.Product.id == models.StockMovement.product_id)
              .filter(models.Product.shop_id == DEMO_SHOP_ID)
              .options(joinedload(models.StockMovement.product), joinedload(models.StockMovement.user))
              .order_by(models.StockMovement.created_at.desc(), models.StockMovement.id.desc())
              .limit(3).all())
    return {"shop_name": shop.name, "summary": analytics_service.summary(db, DEMO_SHOP_ID),
            "low_stock": low, "recent_movements": recent}
