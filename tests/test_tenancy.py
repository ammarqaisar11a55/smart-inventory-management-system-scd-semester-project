"""
tests/test_tenancy.py - Every shop sees and changes only its own inventory.

A second shop is created through the real sign-up endpoint, then it tries to
read and change the first shop's data. Every attempt must fail as if the
record did not exist (404), and the first shop's data must stay unchanged.
"""
import pytest

SIGNUP = {"name": "Ali Raza", "shop_name": "Raza General Store",
          "email": "ali@razastore.pk", "password": "secret123"}


@pytest.fixture
def other(anonymous):
    """A second shop created by signing up; returns its auth headers."""
    response = anonymous.post("/auth/register", json=SIGNUP)
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["user"]["shop_name"] == "Raza General Store"
    assert body["user"]["role"] == "admin"
    return {"Authorization": f"Bearer {body['access_token']}"}


def test_signup_creates_an_empty_shop(anonymous, other):
    me = anonymous.get("/auth/me", headers=other).json()
    assert me["shop_name"] == "Raza General Store"
    summary = anonymous.get("/analytics/summary", headers=other).json()
    assert summary["total_products"] == 0 and summary["total_stock_value"] == 0
    assert anonymous.get("/products", headers=other).json() == []
    assert anonymous.get("/alerts", headers=other).json() == []


def test_signup_rejects_duplicate_email_and_short_password(anonymous, other):
    assert anonymous.post("/auth/register", json=SIGNUP).status_code == 409
    weak = {**SIGNUP, "email": "new@shop.pk", "password": "short"}
    assert anonymous.post("/auth/register", json=weak).status_code == 400


def test_other_shop_cannot_read_or_change_my_product(client, anonymous, other):
    assert anonymous.get("/products/1", headers=other).status_code == 404
    assert anonymous.put("/products/1", json={"quantity": 0}, headers=other).status_code == 404
    assert anonymous.delete("/products/1", headers=other).status_code == 404
    assert anonymous.post("/stock/out", json={"product_id": 1, "quantity": 1}, headers=other).status_code == 404
    cart = {"items": [{"product_id": 1, "quantity": 1}], "payment_method": "card"}
    assert anonymous.post("/pos/checkout", json=cart, headers=other).status_code == 404
    assert anonymous.get("/ml/forecast/1", headers=other).status_code in (404, 503)
    # The first shop's data is untouched.
    assert client.get("/products/1").json()["quantity"] == 60


def test_other_shop_cannot_see_my_alerts_or_movements(client, anonymous, other):
    client.post("/stock/out", json={"product_id": 1, "quantity": 45})      # raises an alert
    mine = client.get("/alerts").json()
    assert any(a["product_id"] == 1 for a in mine)
    assert anonymous.get("/alerts", headers=other).json() == []
    assert anonymous.get("/stock/movements", headers=other).json() == []
    alert_id = next(a["id"] for a in mine if a["product_id"] == 1)
    assert anonymous.put(f"/alerts/{alert_id}/read", headers=other).status_code == 404


def test_same_sku_and_category_name_allowed_in_another_shop(anonymous, other):
    cat = anonymous.post("/categories", json={"name": "Grocery"}, headers=other)
    sup = anonymous.post("/suppliers", json={"name": "Local Wholesaler"}, headers=other)
    assert cat.status_code == 201 and sup.status_code == 201
    product = {"sku": "GRO-001", "name": "Rice 1kg", "category_id": cat.json()["id"],
               "supplier_id": sup.json()["id"], "cost_price": 300, "sale_price": 360, "quantity": 10}
    assert anonymous.post("/products", json=product, headers=other).status_code == 201
    # ... but it cannot use the first shop's category.
    stolen = {**product, "sku": "GRO-002", "category_id": 1}
    assert anonymous.post("/products", json=stolen, headers=other).status_code == 400


def test_public_demo_overview_needs_no_login(anonymous):
    response = anonymous.get("/public/demo-overview")
    assert response.status_code == 200
    body = response.json()
    assert body["shop_name"] == "Test Mart"
    assert body["summary"]["total_products"] == 4
