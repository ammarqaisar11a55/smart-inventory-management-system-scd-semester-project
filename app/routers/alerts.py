"""
routers/alerts.py - Low-stock notifications.

Why: the dashboard needs a list of unread warnings and a badge count, and
the user must be able to dismiss (mark as read) an alert once handled.
The rules that CREATE alerts live in services/alert_service.py.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db
from app.services import alert_service

router = APIRouter(prefix="/alerts", tags=["Alerts"])


@router.get("", response_model=list[schemas.AlertOut], summary="List unread alerts",
            description="Unread low-stock alerts, newest first. The list length is the dashboard badge count.")
def list_alerts(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return alert_service.list_unread(db, user.shop_id)


@router.put("/{alert_id}/read", response_model=schemas.AlertOut, summary="Mark an alert as read",
            description="Requires a JWT. Hides the alert from the unread list.",
            responses={404: {"model": schemas.Message, "description": "Alert not found"}})
def mark_read(alert_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    alert = alert_service.shop_alerts(db, user.shop_id).filter(models.Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Alert {alert_id} not found.")
    alert.is_read = True
    db.commit()
    db.refresh(alert)
    return alert


@router.post("/scan", response_model=schemas.AlertScanResult, summary="Scan all products for low stock",
             description="Requires a JWT. Runs the low-stock rule on every product, e.g. after a bulk import. "
                         "Never creates duplicate unread alerts.")
def scan(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return {"created": alert_service.scan_all_products(db, user.shop_id)}
