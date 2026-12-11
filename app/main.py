"""
main.py - Entry point of the FastAPI application.

Run with:  uvicorn app.main:app --reload

What happens here:
    1. Create the FastAPI app with grouped Swagger tags.
    2. Allow the React dev server (http://localhost:5173) to call the API (CORS).
    3. Load the ML model once at startup.
    4. Register all routers (auth, categories, products, ...).
    5. Turn validation errors into 400 responses with readable messages.
"""
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.routers import alerts, analytics, auth, categories, ml, pos, products, public, stock, suppliers
from app.services import forecast_service

TAGS = [
    {"name": "Auth", "description": "Sign up (creates your own shop), log in (get a JWT) and see the current user."},
    {"name": "Categories", "description": "CRUD for product categories."},
    {"name": "Suppliers", "description": "CRUD for suppliers."},
    {"name": "Products", "description": "CRUD for products plus combined search and filters."},
    {"name": "POS", "description": "Point of sale: sell a whole cart in one transaction and get a receipt."},
    {"name": "Stock", "description": "Stock in / stock out and movement history."},
    {"name": "Alerts", "description": "Low-stock notifications."},
    {"name": "Analytics", "description": "KPIs, top sellers, slow movers and category breakdown."},
    {"name": "Reports", "description": "Downloadable CSV stock report and monthly sales report."},
    {"name": "ML", "description": "AI demand forecasting (scikit-learn Linear Regression) and reorder suggestions."},
    {"name": "Public", "description": "Read-only demo-shop figures for the landing page. No login needed."},
]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Load the model once. If it is missing the API still starts; ML endpoints return 503.
    if forecast_service.load_model():
        print("Demand model loaded from", forecast_service.MODEL_PATH)
    else:
        print("WARNING: ml/demand_model.pkl not found - ML endpoints will return 503 until you train it.")
    yield


app = FastAPI(
    title="Smart Inventory Management System",
    description="FastAPI + MySQL backend for managing products, suppliers and stock, with low-stock "
                "alerts, analytics, reports and AI demand forecasting.\n\n"
                "Every account belongs to a **shop** and only ever sees that shop's inventory. "
                "**To try the endpoints:** click **Authorize**, enter the demo account "
                "`admin@inventory.com` / `admin123` (or sign up with `POST /auth/register`), then call any endpoint.",
    version="1.0.0",
    openapi_tags=TAGS,
    lifespan=lifespan,
)

# Which websites may call this API from a browser. In production set
# CORS_ORIGINS to the deployed frontend, e.g. https://smart-inventory.vercel.app
CORS_ORIGINS = [origin.strip() for origin in
                os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
                if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "X-Total-Count"],
)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError):
    """Return 400 (as the assignment asks) with one readable message per invalid field."""
    errors = []
    for err in exc.errors():
        field = ".".join(str(part) for part in err["loc"] if part not in ("body", "query", "path"))
        errors.append({"field": field, "message": err["msg"]})
    summary = "; ".join(f"{e['field']}: {e['message']}" for e in errors)
    return JSONResponse(status_code=status.HTTP_400_BAD_REQUEST,
                        content={"detail": f"Validation error - {summary}", "errors": errors})


for router in (auth.router, categories.router, suppliers.router, products.router, pos.router, stock.router,
               alerts.router, analytics.router, analytics.reports_router, ml.router, public.router):
    app.include_router(router)


@app.get("/", include_in_schema=False)
def root():
    return {"status": "ok", "docs": "/docs", "model_loaded": forecast_service._model is not None}
