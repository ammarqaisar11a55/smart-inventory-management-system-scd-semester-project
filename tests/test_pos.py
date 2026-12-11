"""
tests/test_pos.py - Point-of-sale checkout: a whole cart is sold in one
transaction, or nothing is sold at all.
"""


def stock(client, product_id):
    return client.get(f"/products/{product_id}").json()["quantity"]


def test_checkout_sells_every_line_and_returns_change(client, auth_headers):
    # Rice: 1950 x 2, Water: 90 x 3  ->  4170
    body = {"items": [{"product_id": 1, "quantity": 2}, {"product_id": 3, "quantity": 3}],
            "payment_method": "cash", "amount_tendered": 5000}
    response = client.post("/pos/checkout", json=body, headers=auth_headers)
    assert response.status_code == 201, response.text
    receipt = response.json()
    assert receipt["total"] == 4170
    assert receipt["change"] == 830
    assert receipt["total_units"] == 5
    assert stock(client, 1) == 58 and stock(client, 3) == 147
    sales = client.get("/stock/movements", params={"type": "OUT"}).json()
    assert len(sales) == 2 and all(m["note"].startswith(receipt["receipt_no"]) for m in sales)


def test_checkout_is_all_or_nothing(client, auth_headers):
    # Cola has 30 in stock: the second line fails, so the rice must not be sold either.
    body = {"items": [{"product_id": 1, "quantity": 1}, {"product_id": 4, "quantity": 31}],
            "payment_method": "card"}
    response = client.post("/pos/checkout", json=body, headers=auth_headers)
    assert response.status_code == 400
    assert "nothing was sold" in response.json()["detail"]
    assert stock(client, 1) == 60 and stock(client, 4) == 30
    assert client.get("/stock/movements").json() == []


def test_checkout_merges_duplicate_lines_and_raises_alert(client, auth_headers):
    # Rice 60 in stock, reorder level 20: 25 + 20 = 45 sold leaves 15 -> alert.
    body = {"items": [{"product_id": 1, "quantity": 25}, {"product_id": 1, "quantity": 20}],
            "payment_method": "card"}
    receipt = client.post("/pos/checkout", json=body, headers=auth_headers).json()
    assert len(receipt["items"]) == 1 and receipt["items"][0]["quantity"] == 45
    assert receipt["low_stock_alerts"] == ["Basmati Rice 5kg"]
    assert stock(client, 1) == 15


def test_cash_must_cover_the_total(client, auth_headers):
    body = {"items": [{"product_id": 1, "quantity": 1}], "payment_method": "cash", "amount_tendered": 1000}
    response = client.post("/pos/checkout", json=body, headers=auth_headers)
    assert response.status_code == 400
    assert stock(client, 1) == 60
