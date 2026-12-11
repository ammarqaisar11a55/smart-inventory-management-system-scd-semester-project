"""
tests/test_search_and_stock.py - Search filters, stock-out validation,
low-stock alerts and the analytics summary.
"""


def skus(response) -> list[str]:
    return [item["sku"] for item in response.json()["items"]]


# ----------------------------------------------------------------- search
def test_search_by_text_is_case_insensitive(client):
    response = client.get("/products/search", params={"q": "sugar"})
    assert response.status_code == 200
    assert skus(response) == ["GRO-002"]


def test_search_with_combined_filters(client):
    # Beverages + price <= 200 + low stock -> only Cola (30 <= 40).
    response = client.get("/products/search", params={
        "category_id": 2, "max_price": 200, "low_stock": "true",
    })
    assert skus(response) == ["BEV-002"]


def test_search_sorting(client):
    response = client.get("/products/search", params={"sort_by": "price", "order": "desc"})
    assert skus(response)[0] == "GRO-001"  # most expensive first


# ----------------------------------------------------------------- stock
def test_stock_out_more_than_available_is_rejected(client, auth_headers):
    response = client.post("/stock/out", json={"product_id": 1, "quantity": 61}, headers=auth_headers)
    assert response.status_code == 400
    assert "Not enough stock" in response.json()["detail"]
    # Quantity must be unchanged.
    assert client.get("/products/1").json()["quantity"] == 60


def test_stock_out_creates_alert_once(client, auth_headers):
    # Rice: 60 in stock, reorder level 20. Selling 45 leaves 15 -> alert.
    first = client.post("/stock/out", json={"product_id": 1, "quantity": 45}, headers=auth_headers)
    assert first.status_code == 201
    assert first.json()["product"]["quantity"] == 15
    assert first.json()["alert_created"] is True

    # Selling again must NOT create a duplicate unread alert.
    second = client.post("/stock/out", json={"product_id": 1, "quantity": 1}, headers=auth_headers)
    assert second.json()["alert_created"] is False
    rice_alerts = [a for a in client.get("/alerts").json() if a["product_id"] == 1]
    assert len(rice_alerts) == 1


def test_stock_in_closes_alert(client, auth_headers):
    client.post("/stock/out", json={"product_id": 1, "quantity": 45}, headers=auth_headers)
    client.post("/stock/in", json={"product_id": 1, "quantity": 100}, headers=auth_headers)
    assert all(a["product_id"] != 1 for a in client.get("/alerts").json())


def test_movement_history_filter(client, auth_headers):
    client.post("/stock/in", json={"product_id": 3, "quantity": 10}, headers=auth_headers)
    client.post("/stock/out", json={"product_id": 3, "quantity": 4}, headers=auth_headers)
    outs = client.get("/stock/movements", params={"product_id": 3, "type": "OUT"}).json()
    assert len(outs) == 1 and outs[0]["quantity"] == 4


# ----------------------------------------------------------------- analytics
def test_summary_matches_manual_calculation(client):
    summary = client.get("/analytics/summary").json()
    expected_value = 60 * 1650 + 15 * 140 + 150 * 70 + 30 * 150
    assert summary["total_products"] == 4
    assert summary["total_stock_units"] == 60 + 15 + 150 + 30
    assert summary["total_stock_value"] == expected_value
    assert summary["low_stock_count"] == 2  # Sugar and Cola


def test_daily_sales_has_one_row_per_day(client, auth_headers):
    client.post("/stock/out", json={"product_id": 3, "quantity": 7}, headers=auth_headers)
    rows = client.get("/analytics/daily-sales", params={"days": 7}).json()
    assert len(rows) == 7
    assert rows[-1]["units"] == 7  # today's sale is in the last row
    assert rows[-1]["revenue"] == 7 * 90
