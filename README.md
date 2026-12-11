# Smart Inventory Management System

A web-based inventory system for small shops and warehouses. It stores products, suppliers and every stock movement in **MySQL**, raises **low-stock alerts**, produces **analytics and reports**, and uses a **Machine Learning model (scikit-learn Linear Regression)** to forecast next month's demand and suggest reorder quantities.

Assignment 4: *Database Operations, Service Implementation & API Development*.

| Part | Technology |
|---|---|
| Backend API | Python 3.11+, FastAPI, SQLAlchemy 2, PyMySQL, Pydantic v2 |
| Database | MySQL 8 |
| Auth | JWT (python-jose) + bcrypt (passlib) |
| ML | scikit-learn, pandas, NumPy, joblib |
| Frontend | React 18 + Vite, React Router, Axios, Recharts, motion |
| API docs / testing | Swagger UI (`/docs`), Postman collection, pytest |

---

## Features

- **Anyone can sign up.** Each account creates its own **shop** with a private inventory; every endpoint only ever returns the logged-in shop's data. A demo shop with a year of history is included.
- **Point of sale**: sell a whole cart in one transaction (nothing is sold if any line is short), cash with change or card, printable receipt.
- **CRUD** for products, categories and suppliers (201 / 400 / 404 / 409 status codes, JWT on every endpoint).
- **Stock in / stock out** with a full movement history. A stock-out larger than the available quantity is rejected.
- **Search and filter**: text (name or SKU), category, supplier, price range, low stock only, sorting.
- **Low-stock alerts**: created automatically when a product reaches its reorder level (no duplicates), closed automatically after a delivery, and shown with a badge on the dashboard.
- **Analytics**: stock value, top sellers, slow movers, stock value per category, daily sales.
- **Reports**: downloadable CSV stock report and a monthly sales report.
- **AI demand forecast**: per-product prediction, reorder suggestions and model metrics (MAE, RMSE, R²).
- **React dashboard**: light and dark theme, keyboard accessible, responsive down to 280 px.

---

## Project structure

```
app/                  FastAPI backend
  main.py             app, routers, CORS, startup (loads the ML model)
  database.py         MySQL engine, sessions, get_db()
  models.py           SQLAlchemy tables
  schemas.py          Pydantic request / response models
  auth.py             bcrypt hashing, JWT, get_current_user
  routers/            one file per API area (auth, products, stock, ...)
  services/           business logic (alerts, stock, search, analytics, forecast)
ml/
  generate_data.py    creates 12 months of daily sales and loads them into MySQL
  train_model.py      trains + evaluates the model, saves demand_model.pkl and metrics.json
sql/
  schema.sql          CREATE DATABASE + all tables
  seed.sql            admin user, 5 categories, 4 suppliers, 25 products
tests/                pytest tests (run against a separate MySQL test database)
frontend/             React + Vite app
docs/                 report (Markdown + LaTeX), Postman collection, screenshot list
```

---

## Run it on Windows (step by step)

### 1. Install the tools

- **Python 3.11 or newer**: <https://www.python.org/downloads/> (tick *Add python.exe to PATH* during setup).
- **Node.js LTS**: <https://nodejs.org/>
- **MySQL 8 Community Server + MySQL Workbench**: <https://dev.mysql.com/downloads/installer/>. Remember the root password you choose.

### 2. Create and activate a virtual environment

Open **PowerShell** in the project folder:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

If PowerShell blocks the script, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use **Command Prompt** with `venv\Scripts\activate.bat`.

### 3. Install the Python packages

```powershell
pip install -r requirements.txt
```

### 4. Create the `.env` file

```powershell
copy .env.example .env
```

Open `.env` and set at least `DB_PASSWORD` (your MySQL password) and `JWT_SECRET` (any long random text). The defaults use `root` on `127.0.0.1:3306`.

### 5. Create the database

In **MySQL Workbench**: *File > Open SQL Script* > `sql/schema.sql` > run it (lightning icon). Then open `sql/seed.sql` and run it too.

Or from a terminal:

```powershell
mysql -u root -p < sql\schema.sql
mysql -u root -p < sql\seed.sql
```

> **Optional, recommended:** use a dedicated MySQL user instead of root. Run this in Workbench (choose your own password), then put the same user and password in `.env`:
> ```sql
> CREATE USER 'inventory_user'@'localhost' IDENTIFIED BY 'choose-a-password';
> GRANT ALL ON inventory_db.* TO 'inventory_user'@'localhost';
> GRANT ALL ON inventory_test.* TO 'inventory_user'@'localhost';
> ```

### 6. Generate sales history and train the model

```powershell
python ml\generate_data.py
python ml\train_model.py
```

The first command writes `ml/sales_history.csv` and inserts about 7,500 sales and 300 deliveries into MySQL. The second prints MAE, RMSE and R², and saves `ml/demand_model.pkl` and `ml/metrics.json`.

### 7. Start the backend

```powershell
uvicorn app.main:app --reload
```

### 8. Start the frontend (second terminal)

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

### 9. Open the app

- React app: <http://localhost:5173>
- Swagger UI: <http://127.0.0.1:8000/docs>

### 10. Log in or sign up

- Demo shop: `admin@inventory.com` / `admin123` (or click **Use the demo account** on the login page).
- Your own shop: click **Sign up** on the landing page. You start with an empty inventory and a getting-started checklist.

In Swagger, click **Authorize**, type the email in *username* and the password, and every endpoint works for that account's shop.

> **Upgrading a database created before sign-up existed?** Run `sql/migrate_to_shops.sql` once. It keeps all your data and moves it into the demo shop. A fresh install does not need it.

---

## Tests

The tests use a **separate database** (`TEST_DB_NAME`, default `inventory_test`) that they create and reset themselves, so your real data is never touched. The MySQL user in `.env` needs permission to create it (root has it; the `inventory_user` above was granted it).

```powershell
python -m pytest -v
```

25 tests cover product CRUD, status codes (400 / 401 / 404 / 409), the category delete rule, combined search filters, stock-out validation, alert creation and de-duplication, the analytics totals, point-of-sale checkout (all-or-nothing), and **shop isolation** (a second shop created through sign-up cannot read or change the first shop's data).

## Postman

Import `docs/postman_collection.json`. Run **Auth > Log in and receive a JWT** first: it stores the token in the `{{token}}` variable that every protected request uses. **Products > Create a product** stores the new id in `{{product_id}}` for the update and delete requests.

## Frontend build

```powershell
cd frontend
npm run build
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Access denied for user` | Check `DB_USER` / `DB_PASSWORD` in `.env`. |
| `Unknown database 'inventory_db'` | Run `sql/schema.sql` first. |
| ML endpoints return 503 | Run `python ml\generate_data.py` and `python ml\train_model.py`, then restart uvicorn. |
| React app says it cannot reach the server | Make sure uvicorn is running and `frontend/.env` has `VITE_API_URL=http://127.0.0.1:8000`. |
| Reorder forecasts look odd after re-seeding | Re-run `generate_data.py` after `seed.sql` (seeding clears the sales history). |

## Re-running from scratch

`schema.sql` drops and recreates all tables, and `seed.sql` empties them before inserting, so running both again (then `generate_data.py`) always gives the same clean demo data.
