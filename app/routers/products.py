"""
routers/products.py - Full CRUD for products + the search/filter endpoint.

Why: products are the heart of the system and the main CRUD demo. Every
query is limited to the logged-in user's shop.
Status codes follow REST conventions:
    201 created, 404 not found, 400 bad input (e.g. unknown category),
    409 duplicate SKU, 204 deleted.
"""
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session, joinedload

from app import models, schemas
from app.auth import get_current_user
from app.database import get_db
from app.services import alert_service, product_service

router = APIRouter(prefix="/products", tags=["Products"])

NOT_FOUND = {404: {"model": schemas.Message, "description": "Product not found"}}


# ------------------------------------------------------------------ helpers
def get_product_or_404(db: Session, shop_id: int, product_id: int) -> models.Product:
    """Only finds products of the caller's own shop; another shop's id is a 404."""
    product = (db.query(models.Product)
               .options(joinedload(models.Product.category), joinedload(models.Product.supplier))
               .filter(models.Product.id == product_id, models.Product.shop_id == shop_id).first())
    if not product:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=f"Product {product_id} not found.")
    return product


def ensure_unique_sku(db: Session, shop_id: int, sku: str, exclude_id: int | None = None) -> None:
    query = db.query(models.Product).filter(models.Product.shop_id == shop_id, models.Product.sku == sku)
    if exclude_id:
        query = query.filter(models.Product.id != exclude_id)
    if query.first():
        raise HTTPException(status.HTTP_409_CONFLICT, detail=f"SKU '{sku}' already exists.")


def ensure_references_exist(db: Session, shop_id: int, category_id: int | None, supplier_id: int | None) -> None:
    """Category and supplier must exist AND belong to the same shop (clear 400, not a raw FK error)."""
    if category_id is not None and not db.query(models.Category).filter(
            models.Category.id == category_id, models.Category.shop_id == shop_id).first():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=f"Category {category_id} does not exist.")
    if supplier_id is not None and not db.query(models.Supplier).filter(
            models.Supplier.id == supplier_id, models.Supplier.shop_id == shop_id).first():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=f"Supplier {supplier_id} does not exist.")


# ------------------------------------------------------------------ read
@router.get("", response_model=list[schemas.ProductOut], summary="List products (paginated)",
            description="Returns products ordered by id. Use `skip` and `limit` for pagination. "
                        "The total number of products is sent in the `X-Total-Count` header.")
def list_products(response: Response, skip: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=500),
                  db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    mine = db.query(models.Product).filter(models.Product.shop_id == user.shop_id)
    response.headers["X-Total-Count"] = str(mine.count())
    return (mine.options(joinedload(models.Product.category), joinedload(models.Product.supplier))
            .order_by(models.Product.id).offset(skip).limit(limit).all())


# NOTE: /search must be declared BEFORE /{product_id}, otherwise FastAPI would
# try to read the word "search" as a product id.
@router.get("/search", response_model=schemas.ProductPage, summary="Search and filter products",
            description="All parameters are optional and can be combined. `q` matches name or SKU "
                        "(partial, case-insensitive). `low_stock=true` keeps only products where "
                        "quantity <= reorder_level.")
def search_products(
    q: str | None = Query(None, description="Text to find in name or SKU"),
    category_id: int | None = Query(None, gt=0),
    supplier_id: int | None = Query(None, gt=0),
    min_price: float | None = Query(None, ge=0, description="Minimum sale price"),
    max_price: float | None = Query(None, ge=0, description="Maximum sale price"),
    low_stock: bool | None = Query(None),
    sort_by: str = Query("name", pattern="^(name|price|quantity|sku)$"),
    order: str = Query("asc", pattern="^(asc|desc)$"),
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="min_price cannot be greater than max_price.")
    query = product_service.search_products(db, user.shop_id, q, category_id, supplier_id, min_price, max_price,
                                            low_stock, sort_by, order)
    return {"total": query.count(), "items": query.offset(skip).limit(limit).all()}


@router.get("/{product_id}", response_model=schemas.ProductOut, summary="Get one product",
            description="Returns a single product with its category and supplier names.", responses=NOT_FOUND)
def get_product(product_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return get_product_or_404(db, user.shop_id, product_id)


# ------------------------------------------------------------------ create
@router.post("", response_model=schemas.ProductOut, status_code=status.HTTP_201_CREATED,
             summary="Create a product",
             description="Requires a JWT. SKU must be unique (409). Category and supplier must exist (400). "
                         "If the starting quantity is already at or below the reorder level, an alert is created.",
             responses={409: {"model": schemas.Message, "description": "Duplicate SKU"},
                        400: {"model": schemas.Message, "description": "Invalid data"}})
def create_product(data: schemas.ProductCreate, db: Session = Depends(get_db),
                   user: models.User = Depends(get_current_user)):
    ensure_unique_sku(db, user.shop_id, data.sku)
    ensure_references_exist(db, user.shop_id, data.category_id, data.supplier_id)
    product = models.Product(**data.model_dump(), shop_id=user.shop_id)
    db.add(product)
    db.flush()
    alert_service.check_product_stock(db, product)
    db.commit()
    return get_product_or_404(db, user.shop_id, product.id)


# ------------------------------------------------------------------ update
@router.put("/{product_id}", response_model=schemas.ProductOut, summary="Update a product",
            description="Requires a JWT. Send only the fields you want to change. "
                        "Re-checks the low-stock rule afterwards.",
            responses={**NOT_FOUND, 409: {"model": schemas.Message, "description": "Duplicate SKU"}})
def update_product(product_id: int, data: schemas.ProductUpdate, db: Session = Depends(get_db),
                   user: models.User = Depends(get_current_user)):
    product = get_product_or_404(db, user.shop_id, product_id)
    changes = data.model_dump(exclude_unset=True)
    if "sku" in changes:
        ensure_unique_sku(db, user.shop_id, changes["sku"], exclude_id=product_id)
    ensure_references_exist(db, user.shop_id, changes.get("category_id"), changes.get("supplier_id"))
    for field, value in changes.items():
        setattr(product, field, value)
    db.flush()
    alert_service.check_product_stock(db, product)
    db.commit()
    db.expire_all()  # reload category/supplier names in case they changed
    return get_product_or_404(db, user.shop_id, product_id)


# ------------------------------------------------------------------ delete
@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a product",
               description="Requires a JWT. Also deletes the product's stock movements and alerts "
                           "(ON DELETE CASCADE).", responses=NOT_FOUND)
def delete_product(product_id: int, db: Session = Depends(get_db),
                   user: models.User = Depends(get_current_user)):
    product = get_product_or_404(db, user.shop_id, product_id)
    db.delete(product)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
