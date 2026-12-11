"""
database.py - MySQL connection setup.

Why this file exists:
    Every router needs to talk to MySQL. Instead of opening a new connection
    in each endpoint, we build ONE engine (a connection pool) here and hand out
    short-lived sessions through the get_db() dependency.

Connection details come from the .env file, so no password is hard-coded.
"""
import os
from urllib.parse import quote_plus

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# Read the .env file in the project root (DB_HOST, DB_USER, ...).
load_dotenv()


def build_database_url(db_name: str | None = None) -> str:
    """Build the SQLAlchemy URL for MySQL using the PyMySQL driver."""
    host = os.getenv("DB_HOST", "127.0.0.1")
    port = os.getenv("DB_PORT", "3306")
    user = os.getenv("DB_USER", "root")
    # quote_plus() makes passwords with symbols like @ or # safe inside a URL.
    password = quote_plus(os.getenv("DB_PASSWORD", ""))
    # db_name="" means "connect to the server only" (used by tests to CREATE DATABASE).
    name = os.getenv("DB_NAME", "inventory_db") if db_name is None else db_name
    return f"mysql+pymysql://{user}:{password}@{host}:{port}/{name}?charset=utf8mb4"


# pool_pre_ping checks a connection is still alive before using it,
# which avoids "MySQL server has gone away" errors after idle time.
engine = create_engine(build_database_url(), pool_pre_ping=True, pool_recycle=3600)

# Each request gets its own Session from this factory.
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """Parent class for all ORM models (see models.py)."""


def get_db():
    """FastAPI dependency: open a session for one request, always close it after."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
