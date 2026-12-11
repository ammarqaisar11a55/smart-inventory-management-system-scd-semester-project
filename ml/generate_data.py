"""
ml/generate_data.py - Create 12 months of realistic daily sales history.

Why: a forecasting model needs history to learn from, and a brand-new
system has none. We simulate it with patterns a real shop would see:

    * base demand   - each product sells at its own typical rate
                      (water sells a lot, a power bank rarely)
    * weekly season - more sales on Saturday and Sunday
    * yearly season - drinks sell more in summer, stationery at school start
    * trend         - some products slowly grow or decline month by month
    * noise         - daily counts are random (Poisson distribution)

Output:
    1. ml/sales_history.csv           (date, product_id, sku, units_sold, sale_price)
    2. OUT movements in MySQL          (one per product per day with sales)
       plus a monthly IN "supplier delivery" per product equal to that
       month's sales, so the history is balanced and products.quantity
       from seed.sql stays the current stock level.

Re-running is safe: previously generated movements are deleted first.
Run:  python ml/generate_data.py
"""
import sys
from datetime import date, datetime, time, timedelta
from pathlib import Path

import numpy as np
import pandas as pd
from sqlalchemy import text

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))  # so "import app..." works when run as a script

from app.database import SessionLocal  # noqa: E402

CSV_PATH = ROOT / "ml" / "sales_history.csv"
DEMO_SHOP_ID = 1   # history is generated for the demo shop only; other shops are never touched
NOTE_SALE = "Generated sale (history)"
NOTE_RESTOCK = "Generated supplier delivery (history)"
RANDOM_SEED = 42

# Typical units sold per day for each SKU.
BASE_DEMAND = {
    "GRO-001": 4, "GRO-002": 14, "GRO-003": 9, "GRO-004": 6, "GRO-005": 7,
    "BEV-001": 25, "BEV-002": 12, "BEV-003": 8, "BEV-004": 3, "BEV-005": 3,
    "ELE-001": 5, "ELE-002": 0.1, "ELE-003": 0.08, "ELE-004": 0.6, "ELE-005": 0.1,
    "STA-001": 2, "STA-002": 6, "STA-003": 5, "STA-004": 1.5, "STA-005": 0.1,
    "PC-001": 10, "PC-002": 3, "PC-003": 6, "PC-004": 2, "PC-005": 2.5,
}
DEFAULT_DEMAND = 2.0

# Monthly growth (+) or decline (-) for some products, e.g. 0.04 = +4% per month.
TRENDS = {"BEV-003": 0.04, "ELE-001": 0.05, "PC-004": -0.04, "GRO-005": 0.03, "STA-004": -0.03}

WEEKEND_BOOST = 1.3                     # Saturday and Sunday
SUMMER_MONTHS = {5, 6, 7, 8}            # May-August: drinks sell more
SCHOOL_MONTHS = {3, 4, 8}               # school terms start: stationery sells more


def seasonal_factor(category: str, day: date) -> float:
    factor = WEEKEND_BOOST if day.weekday() >= 5 else 1.0
    if category == "Beverages" and day.month in SUMMER_MONTHS:
        factor *= 1.4
    if category == "Stationery" and day.month in SCHOOL_MONTHS:
        factor *= 1.5
    return factor


def date_range() -> list[date]:
    """From the 1st of the month 12 months ago up to yesterday
    (12 complete months + the current month so far)."""
    today = date.today()
    start = date(today.year - 1, today.month, 1)
    return [start + timedelta(days=i) for i in range((today - start).days)]


def load_products(session) -> pd.DataFrame:
    rows = session.execute(text(
        "SELECT p.id, p.sku, p.sale_price, c.name AS category "
        "FROM products p JOIN categories c ON c.id = p.category_id "
        "WHERE p.shop_id = :shop ORDER BY p.id"
    ), {"shop": DEMO_SHOP_ID}).mappings().all()
    if not rows:
        sys.exit("No products found. Run sql/schema.sql and sql/seed.sql first.")
    return pd.DataFrame(rows)


def simulate_sales(products: pd.DataFrame, days: list[date]) -> pd.DataFrame:
    rng = np.random.default_rng(RANDOM_SEED)
    start = days[0]
    records = []
    for product in products.itertuples():
        base = BASE_DEMAND.get(product.sku, DEFAULT_DEMAND)
        trend = TRENDS.get(product.sku, 0.0)
        for day in days:
            months_passed = (day.year - start.year) * 12 + day.month - start.month
            rate = base * (1 + trend) ** months_passed * seasonal_factor(product.category, day)
            units = int(rng.poisson(rate))  # random daily count around the expected rate
            records.append({"date": day.isoformat(), "product_id": product.id, "sku": product.sku,
                            "units_sold": units, "sale_price": float(product.sale_price)})
    return pd.DataFrame(records)


def insert_movements(session, sales: pd.DataFrame) -> tuple[int, int]:
    """Replace previously generated history with the new one."""
    session.execute(text("DELETE m FROM stock_movements m JOIN products p ON p.id = m.product_id "
                         "WHERE p.shop_id = :shop AND m.note IN (:a, :b)"),
                    {"shop": DEMO_SHOP_ID, "a": NOTE_SALE, "b": NOTE_RESTOCK})
    rng = np.random.default_rng(RANDOM_SEED + 1)

    # OUT rows: one per product per day with sales, at a random shop-hours time.
    outs = []
    for row in sales[sales.units_sold > 0].itertuples():
        moment = datetime.combine(date.fromisoformat(row.date), time(int(rng.integers(9, 22)), int(rng.integers(0, 60))))
        outs.append({"pid": row.product_id, "t": "OUT", "q": row.units_sold, "n": NOTE_SALE, "c": moment})

    # IN rows: one delivery per product on the 1st of each month = that month's sales.
    monthly = (sales.assign(month=sales.date.str[:7]).groupby(["product_id", "month"]).units_sold.sum())
    ins = [{"pid": pid, "t": "IN", "q": int(units), "n": NOTE_RESTOCK,
            "c": datetime.strptime(month + "-01 08:00", "%Y-%m-%d %H:%M")}
           for (pid, month), units in monthly.items() if units > 0]

    # Look the user up once and send plain values, so the driver can batch the
    # ~8,000 rows into a few multi-row INSERTs (fast even on a cloud database).
    user_id = session.execute(text("SELECT id FROM users WHERE shop_id = :shop ORDER BY id LIMIT 1"),
                              {"shop": DEMO_SHOP_ID}).scalar()
    rows = [{**row, "u": user_id} for row in ins + outs]
    sql = text("INSERT INTO stock_movements (product_id, movement_type, quantity, note, user_id, created_at) "
               "VALUES (:pid, :t, :q, :n, :u, :c)")
    session.execute(sql, rows)
    session.commit()
    return len(outs), len(ins)


def main():
    days = date_range()
    with SessionLocal() as session:
        products = load_products(session)
        sales = simulate_sales(products, days)
        sales.to_csv(CSV_PATH, index=False)
        print(f"Saved {len(sales):,} daily rows for {products.shape[0]} products "
              f"({days[0]} to {days[-1]}) to {CSV_PATH.relative_to(ROOT)}")
        n_out, n_in = insert_movements(session, sales)
        print(f"Inserted {n_out:,} OUT (sales) and {n_in:,} IN (delivery) movements into MySQL.")


if __name__ == "__main__":
    main()
