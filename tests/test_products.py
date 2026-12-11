"""
tests/test_products.py - CRUD tests for /products (and the category delete rule).

Each test checks both the HTTP status code and the data, so we know the
change really reached MySQL.
"""
NEW_PRODUCT = {
    "sku": "STA-001", "name": "A4 Paper Ream", "category_id": 1, "supplier_id": 1,
    "cost_price": 1350, "sale_price": 1600, "quantity": 40, "reorder_level": 15,
}


def test_create_read_update_delete_product(client, auth_headers):
    # Create
    created = client.post("/products", json=NEW_PRODUCT, headers=auth_headers)
    assert created.status_code == 201
    product_id = created.json()["id"]
    assert created.json()["category_name"] == "Grocery"

    # Read one + read all
    assert client.get(f"/products/{product_id}").json()["sku"] == "STA-001"
    listing = client.get("/products", params={"skip": 0, "limit": 50})
    assert listing.status_code == 200
    assert listing.headers["X-Total-Count"] == "5"

    # Update (partial)
    updated = client.put(f"/products/{product_id}", json={"sale_price": 1700, "name": "A4 Paper"},
                         headers=auth_headers)
    assert updated.status_code == 200
    assert updated.json()["sale_price"] == 1700
    assert updated.json()["name"] == "A4 Paper"

    # Delete
    assert client.delete(f"/products/{product_id}", headers=auth_headers).status_code == 204
    assert client.get(f"/products/{product_id}").status_code == 404


def test_duplicate_sku_returns_409(client, auth_headers):
    response = client.post("/products", json={**NEW_PRODUCT, "sku": "GRO-001"}, headers=auth_headers)
    assert response.status_code == 409


def test_invalid_data_returns_400(client, auth_headers):
    response = client.post("/products", json={**NEW_PRODUCT, "cost_price": -5}, headers=auth_headers)
    assert response.status_code == 400
    assert "cost_price" in response.json()["detail"]


def test_unknown_category_returns_400(client, auth_headers):
    response = client.post("/products", json={**NEW_PRODUCT, "category_id": 999}, headers=auth_headers)
    assert response.status_code == 400


def test_endpoints_require_token(anonymous):
    assert anonymous.post("/products", json=NEW_PRODUCT).status_code == 401
    assert anonymous.get("/products").status_code == 401


def test_cannot_delete_category_with_products(client, auth_headers):
    response = client.delete("/categories/1", headers=auth_headers)
    assert response.status_code == 400
    assert "still has" in response.json()["detail"]
