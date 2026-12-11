"""
ml/train_model.py - Train, evaluate and save the demand forecasting model.

Steps:
    1. Read the daily sales from ml/sales_history.csv.
    2. Aggregate to MONTHLY units sold per product (only complete months).
    3. Build features for each (product, month):
           lag_1          units sold 1 month before
           lag_2          units sold 2 months before
           rolling_mean_3 average of the 3 months before
           month_number   calendar month being predicted (1-12)
           sale_price     product price
           product_id     one-hot encoded (each product gets its own baseline)
       Target: units sold in that month ("next month" relative to the lags).
    4. Time-based split: the LAST 2 months are the test set. We never train on
       the future and test on the past, which would be cheating.
    5. Pipeline = ColumnTransformer (one-hot + scaling) -> LinearRegression.
    6. Print MAE, RMSE, R-squared; save to ml/metrics.json; save the model to
       ml/demand_model.pkl with joblib.

Run:  python ml/train_model.py
"""
import json
from datetime import date, datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

ML_DIR = Path(__file__).resolve().parent
CSV_PATH = ML_DIR / "sales_history.csv"
MODEL_PATH = ML_DIR / "demand_model.pkl"
METRICS_PATH = ML_DIR / "metrics.json"

CATEGORICAL = ["product_id"]
NUMERIC = ["month_number", "lag_1", "lag_2", "rolling_mean_3", "sale_price"]
FEATURES = CATEGORICAL + NUMERIC  # same order as app/services/forecast_service.py
TARGET = "units_sold"
TEST_MONTHS = 2


def load_monthly_sales() -> pd.DataFrame:
    """Daily CSV -> one row per product per complete month."""
    daily = pd.read_csv(CSV_PATH)
    daily["month"] = daily["date"].str[:7]
    current_month = date.today().strftime("%Y-%m")
    daily = daily[daily["month"] < current_month]  # drop the unfinished month
    return (daily.groupby(["product_id", "month"], as_index=False)
            .agg(units_sold=("units_sold", "sum"), sale_price=("sale_price", "last"))
            .sort_values(["product_id", "month"]))


def add_features(monthly: pd.DataFrame) -> pd.DataFrame:
    """Create lag / rolling features per product. shift(1) = 'previous month'."""
    df = monthly.copy()
    by_product = df.groupby("product_id")["units_sold"]
    df["lag_1"] = by_product.shift(1)
    df["lag_2"] = by_product.shift(2)
    df["rolling_mean_3"] = by_product.transform(lambda s: s.shift(1).rolling(3).mean())
    df["month_number"] = df["month"].str[5:7].astype(int)
    # The first 3 months of each product have no full history yet -> drop them.
    return df.dropna(subset=["lag_1", "lag_2", "rolling_mean_3"]).reset_index(drop=True)


def build_pipeline() -> Pipeline:
    preprocess = ColumnTransformer([
        ("product", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL),
        ("numbers", StandardScaler(), NUMERIC),
    ])
    return Pipeline([("preprocess", preprocess), ("model", LinearRegression())])


def main():
    data = add_features(load_monthly_sales())
    months = sorted(data["month"].unique())
    test_months = months[-TEST_MONTHS:]
    train = data[~data["month"].isin(test_months)]
    test = data[data["month"].isin(test_months)]
    print(f"Months with features: {months[0]} .. {months[-1]}  |  train rows: {len(train)}, "
          f"test rows: {len(test)} (test months: {', '.join(test_months)})")

    pipeline = build_pipeline()
    pipeline.fit(train[FEATURES], train[TARGET])
    predictions = np.clip(pipeline.predict(test[FEATURES]), 0, None)

    metrics = {
        "model": "LinearRegression",
        "mae": round(float(mean_absolute_error(test[TARGET], predictions)), 3),
        "rmse": round(float(np.sqrt(mean_squared_error(test[TARGET], predictions))), 3),
        "r2": round(float(r2_score(test[TARGET], predictions)), 4),
        "train_rows": int(len(train)),
        "test_rows": int(len(test)),
        "test_months": test_months,
        "trained_at": datetime.now().isoformat(timespec="seconds"),
        "features": FEATURES,
    }
    print(f"MAE  = {metrics['mae']} units\nRMSE = {metrics['rmse']} units\nR2   = {metrics['r2']}")

    # Refit on ALL months so the saved model knows the most recent behaviour.
    pipeline.fit(data[FEATURES], data[TARGET])
    joblib.dump(pipeline, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metrics, indent=2))
    print(f"Saved model to {MODEL_PATH.name} and metrics to {METRICS_PATH.name}")


if __name__ == "__main__":
    main()
