"""
routers/pos.py - Point of sale (checkout) endpoint.

Why: at the counter a customer buys several products at once. Selling them
one by one through /stock/out could leave a half-finished sale if the third
item is out of stock. /pos/checkout sells the whole cart in ONE transaction:
either every line is sold or nothing is.
"""
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db
from app.services import stock_service

router = APIRouter(prefix="/pos", tags=["POS"])


@router.post("/checkout", response_model=schemas.CheckoutResult, status_code=status.HTTP_201_CREATED,
             summary="Check out a cart",
             description="Requires a JWT. Sells every line of the cart in one transaction and returns a receipt. "
                         "If any product has too little stock, **nothing** is sold (400). Cash payments must "
                         "cover the total and the change is returned. Each line is recorded as an OUT "
                         "movement and may raise a low-stock alert.",
             responses={400: {"model": schemas.Message, "description": "Not enough stock or not enough cash"},
                        404: {"model": schemas.Message, "description": "Unknown product"}})
def checkout(data: schemas.CheckoutRequest, db: Session = Depends(get_db),
             user: models.User = Depends(get_current_user)):
    lines = [(item.product_id, item.quantity) for item in data.items]
    return stock_service.checkout(db, lines, user, data.payment_method, data.amount_tendered, data.note)
