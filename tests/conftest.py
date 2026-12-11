"""
tests/conftest.py - Shared pytest setup.

Why: tests must hit a REAL MySQL database (no in-memory fakes), but must
never touch your real inventory_db. So before the app is imported we point
DB_NAME at a separate database (TEST_DB_NAME, default "inventory_test"),
create it, rebuild the tables and insert a small known data set before
every test.
"""
import os

from dotenv import load_dotenv

load_dotenv(os.getenv("ENV_FILE", ".env"))
os.environ["DB_NAME"] = os.getenv("TEST_DB_NAME", "inventory_test")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402

from app import models  # noqa: E402
from app.auth import hash_password  # noqa: E402
from app.database import Base, SessionLocal, build_database_url, engine, engine_options  # noqa: E402
from app.main import app  # noqa: E402

ADMIN_EMAIL = "admin@test.com"
ADMIN_PASSWORD = "admin123"


def create_test_database() -> None:
    server_url = build_database_url(db_name="").replace("/?", "?")
    server = create_engine(server_url, **engine_options())
    with server.connect() as conn:
        conn.execute(text(f"CREATE DATABASE IF NOT EXISTS `{os.environ['DB_NAME']}` "
                          "CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"))
    server.dispose()


@pytest.fixture(scope="session", autouse=True)
def test_database():
    create_test_database()
    yield
    engine.dispose()


def seed(db) -> None:
    db.add(models.Shop(id=1, name="Test Mart"))
    db.flush()
    db.add(models.User(id=1, shop_id=1, name="Test Admin", email=ADMIN_EMAIL,
                       password_hash=hash_password(ADMIN_PASSWORD), role="admin"))
    db.add_all([
        models.Category(id=1, shop_id=1, name="Grocery"),
        models.Category(id=2, shop_id=1, name="Beverages"),
        models.Supplier(id=1, shop_id=1, name="Al-Noor Traders", phone="0300-4123456"),
        models.Supplier(id=2, shop_id=1, name="Punjab Beverage Distributors"),
    ])
    db.flush()
    db.add_all([
        models.Product(id=1, shop_id=1, sku="GRO-001", name="Basmati Rice 5kg", category_id=1, supplier_id=1,
                       cost_price=1650, sale_price=1950, quantity=60, reorder_level=20),
        models.Product(id=2, shop_id=1, sku="GRO-002", name="Sugar 1kg", category_id=1, supplier_id=1,
                       cost_price=140, sale_price=165, quantity=15, reorder_level=40),
        models.Product(id=3, shop_id=1, sku="BEV-001", name="Mineral Water 1.5L", category_id=2, supplier_id=2,
                       cost_price=70, sale_price=90, quantity=150, reorder_level=50),
        models.Product(id=4, shop_id=1, sku="BEV-002", name="Cola 1.5L", category_id=2, supplier_id=2,
                       cost_price=150, sale_price=190, quantity=30, reorder_level=40),
    ])
    db.commit()


@pytest.fixture(autouse=True)
def fresh_data():
    """Drop and recreate all tables before each test so tests never affect each other."""
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    yield


def login(test_client, email=ADMIN_EMAIL, password=ADMIN_PASSWORD) -> dict:
    response = test_client.post("/auth/login", data={"username": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture
def client():
    """Test client logged in as the seeded shop's admin (every endpoint needs a JWT)."""
    with TestClient(app) as test_client:
        test_client.headers.update(login(test_client))
        yield test_client


@pytest.fixture
def anonymous():
    """Test client with no token."""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def auth_headers(client):
    return {"Authorization": client.headers["Authorization"]}
