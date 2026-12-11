"""
schemas.py - Pydantic models that describe request bodies and responses.

Why: Pydantic validates incoming JSON (e.g. "quantity must be > 0") before
our code runs, and the response models control exactly which fields the API
returns (so password_hash is never sent back). Swagger UI builds its forms
and examples from these classes.
"""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ORMModel(BaseModel):
    """Base for response models: allows building them straight from ORM objects."""
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------- Auth / users
class UserCreate(BaseModel):
    """Sign-up: creates a new shop with this person as its owner."""
    name: str = Field(min_length=2, max_length=100, examples=["Ali Raza"])
    shop_name: str = Field(min_length=2, max_length=150, examples=["Raza General Store"])
    email: EmailStr = Field(examples=["ali@razastore.pk"])
    password: str = Field(min_length=8, max_length=72, examples=["secret123"])


class UserOut(ORMModel):
    id: int
    name: str
    email: EmailStr
    role: str
    shop_id: int
    shop_name: str | None = None
    created_at: datetime | None = None


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------------------------------------------------------------- Categories
class CategoryBase(BaseModel):
    name: str = Field(min_length=2, max_length=100, examples=["Beverages"])
    description: str | None = Field(default=None, examples=["Soft drinks, juices and water"])


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = None


class CategoryOut(ORMModel, CategoryBase):
    id: int
    product_count: int = 0
    created_at: datetime | None = None
    updated_at: datetime | None = None


# ---------------------------------------------------------------- Suppliers
class SupplierBase(BaseModel):
    name: str = Field(min_length=2, max_length=150, examples=["Al-Fatah Traders"])
    contact_person: str | None = Field(default=None, max_length=100, examples=["Usman Tariq"])
    phone: str | None = Field(default=None, max_length=30, examples=["0300-1234567"])
    email: EmailStr | None = Field(default=None, examples=["orders@alfatah.pk"])
    address: str | None = Field(default=None, max_length=255, examples=["Main Boulevard, Gulberg III, Lahore"])


class SupplierCreate(SupplierBase):
    pass


class SupplierUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    contact_person: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, max_length=30)
    email: EmailStr | None = None
    address: str | None = Field(default=None, max_length=255)


class SupplierOut(ORMModel, SupplierBase):
    id: int
    product_count: int = 0
    created_at: datetime | None = None
    updated_at: datetime | None = None


# ---------------------------------------------------------------- Products
class ProductBase(BaseModel):
    sku: str = Field(min_length=2, max_length=50, examples=["BEV-001"])
    name: str = Field(min_length=2, max_length=150, examples=["Nestle Pure Life 1.5L"])
    category_id: int = Field(gt=0, examples=[2])
    supplier_id: int = Field(gt=0, examples=[1])
    cost_price: float = Field(ge=0, examples=[70.0])
    sale_price: float = Field(ge=0, examples=[90.0])
    quantity: int = Field(default=0, ge=0, examples=[120])
    reorder_level: int = Field(default=10, ge=0, examples=[40])


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    """All fields optional: send only what you want to change."""
    sku: str | None = Field(default=None, min_length=2, max_length=50)
    name: str | None = Field(default=None, min_length=2, max_length=150)
    category_id: int | None = Field(default=None, gt=0)
    supplier_id: int | None = Field(default=None, gt=0)
    cost_price: float | None = Field(default=None, ge=0)
    sale_price: float | None = Field(default=None, ge=0)
    quantity: int | None = Field(default=None, ge=0)
    reorder_level: int | None = Field(default=None, ge=0)


class ProductOut(ORMModel, ProductBase):
    id: int
    category_name: str | None = None
    supplier_name: str | None = None
    is_low_stock: bool = False
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ProductPage(BaseModel):
    """A page of products plus the total count (for table pagination)."""
    total: int
    items: list[ProductOut]


# ---------------------------------------------------------------- Stock
class StockChange(BaseModel):
    product_id: int = Field(gt=0, examples=[3])
    quantity: int = Field(gt=0, examples=[10], description="Number of units; must be greater than zero")
    note: str | None = Field(default=None, max_length=255, examples=["Delivery from supplier"])


class StockMovementOut(ORMModel):
    id: int
    product_id: int
    product_name: str | None = None
    movement_type: Literal["IN", "OUT"]
    quantity: int
    note: str | None = None
    user_id: int | None = None
    user_name: str | None = None
    created_at: datetime


# ---------------------------------------------------------------- Point of sale
class CartItem(BaseModel):
    product_id: int = Field(gt=0, examples=[6])
    quantity: int = Field(gt=0, examples=[2])


class CheckoutRequest(BaseModel):
    items: list[CartItem] = Field(min_length=1, description="One line per product in the cart")
    payment_method: Literal["cash", "card"] = "cash"
    amount_tendered: float | None = Field(default=None, ge=0, description="Cash given by the customer")
    note: str | None = Field(default=None, max_length=120, examples=["Walk-in customer"])


class ReceiptLine(BaseModel):
    product_id: int
    sku: str
    name: str
    quantity: int
    unit_price: float
    line_total: float
    remaining_stock: int


class CheckoutResult(BaseModel):
    receipt_no: str
    created_at: datetime
    cashier: str
    items: list[ReceiptLine]
    total_units: int
    total: float
    payment_method: Literal["cash", "card"]
    amount_tendered: float | None = None
    change: float | None = None
    low_stock_alerts: list[str] = Field(default=[], description="Products that dropped to or below their reorder level")


class StockChangeResult(BaseModel):
    movement: StockMovementOut
    product: ProductOut
    alert_created: bool = False


# ---------------------------------------------------------------- Alerts
class AlertOut(ORMModel):
    id: int
    product_id: int
    product_name: str | None = None
    message: str
    is_read: bool
    created_at: datetime


class AlertScanResult(BaseModel):
    created: int


# ---------------------------------------------------------------- Analytics
class SummaryOut(BaseModel):
    total_products: int
    total_stock_units: int
    total_stock_value: float = Field(description="Sum of quantity x cost_price, in PKR")
    total_retail_value: float = Field(description="Sum of quantity x sale_price, in PKR")
    low_stock_count: int = Field(description="Products with quantity <= reorder_level (includes out of stock)")
    out_of_stock_count: int
    unread_alerts: int
    total_categories: int
    total_suppliers: int


class TopSellingItem(BaseModel):
    product_id: int
    sku: str
    name: str
    units_sold: int
    revenue: float


class SlowMovingItem(BaseModel):
    product_id: int
    sku: str
    name: str
    quantity: int
    units_sold: int
    stock_value: float


class CategoryBreakdownItem(BaseModel):
    category_id: int
    category_name: str
    product_count: int
    total_units: int
    stock_value: float


class DailySalesItem(BaseModel):
    date: str
    units: int
    revenue: float


class MonthlySalesItem(BaseModel):
    product_id: int
    sku: str
    name: str
    units_sold: int
    revenue: float


class MonthlySalesReport(BaseModel):
    month: str
    total_units: int
    total_revenue: float
    items: list[MonthlySalesItem]


# ---------------------------------------------------------------- Machine learning
class PredictRequest(BaseModel):
    product_id: int = Field(gt=0, examples=[3])
    lag_1: float = Field(ge=0, description="Units sold last month", examples=[120])
    lag_2: float = Field(ge=0, description="Units sold two months ago", examples=[110])
    rolling_mean_3: float = Field(ge=0, description="Average units over the last 3 months", examples=[115])
    month_number: int = Field(ge=1, le=12, description="Calendar month being predicted (1-12)", examples=[1])
    sale_price: float = Field(ge=0, examples=[250])


class PredictResponse(BaseModel):
    product_id: int
    predicted_demand: int
    model: str = "LinearRegression"


class MonthlyUnits(BaseModel):
    month: str
    units: int


class ForecastOut(BaseModel):
    product_id: int
    sku: str
    name: str
    forecast_month: str = Field(description="Month being predicted, YYYY-MM")
    features: dict[str, float]
    predicted_demand: int
    model: str = "LinearRegression"
    history: list[MonthlyUnits] = Field(default=[], description="Units sold in each of the last 12 complete months")


class ReorderSuggestion(BaseModel):
    product_id: int
    sku: str
    name: str
    current_quantity: int
    reorder_level: int
    predicted_demand: int
    suggested_order: int
    estimated_cost: float


class MetricsOut(BaseModel):
    model: str
    mae: float
    rmse: float
    r2: float
    train_rows: int
    test_rows: int
    test_months: list[str]
    trained_at: str
    features: list[str]


class DemoOverview(BaseModel):
    """Read-only figures of the demo shop, shown on the public landing page."""
    shop_name: str
    summary: SummaryOut
    low_stock: list[ProductOut]
    recent_movements: list[StockMovementOut]


class Message(BaseModel):
    detail: str
