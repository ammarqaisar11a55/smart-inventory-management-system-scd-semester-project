"""
database.py - MySQL connection setup.

Why this file exists:
    Every router needs to talk to MySQL. Instead of opening a new connection
    in each endpoint, we build ONE engine (a connection pool) here and hand out
    short-lived sessions through the get_db() dependency.

Connection details come from an env file (.env by default, or the file named
in ENV_FILE, e.g. tidb.env), so no password is hard-coded. Cloud databases
such as TiDB Cloud need TLS: set DB_SSL=true and the server's certificate is
checked against the trusted CA bundle from certifi (or DB_SSL_CA).
"""
import os
from urllib.parse import quote_plus

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# Read the env file (DB_HOST, DB_USER, ...). Hosting platforms usually set real
# environment variables instead, which always win over the file.
load_dotenv(os.getenv("ENV_FILE", ".env"))


def setting(*names: str, default: str = "") -> str:
    """First non-empty variable among names (TiDB Cloud calls them DB_USERNAME / DB_DATABASE)."""
    for name in names:
        value = os.getenv(name)
        if value:
            return value
    return default


def build_database_url(db_name: str | None = None) -> str:
    """Build the SQLAlchemy URL for MySQL using the PyMySQL driver."""
    host = setting("DB_HOST", default="127.0.0.1")
    port = setting("DB_PORT", default="3306")
    user = quote_plus(setting("DB_USER", "DB_USERNAME", default="root"))
    # quote_plus() makes passwords with symbols like @ or # safe inside a URL.
    password = quote_plus(setting("DB_PASSWORD"))
    # db_name="" means "connect to the server only" (used by tests to CREATE DATABASE).
    name = setting("DB_NAME", "DB_DATABASE", default="inventory_db") if db_name is None else db_name
    return f"mysql+pymysql://{user}:{password}@{host}:{port}/{name}?charset=utf8mb4"


def engine_options() -> dict:
    """Pool settings plus TLS when DB_SSL=true (required by TiDB Cloud and most cloud MySQL)."""
    options = {
        "pool_pre_ping": True,   # check a connection is alive before using it
        "pool_recycle": 280,     # cloud servers close idle connections, so renew them first
    }
    if setting("DB_SSL").lower() in ("1", "true", "yes"):
        import certifi
        options["connect_args"] = {"ssl": {"ca": setting("DB_SSL_CA") or certifi.where()}}
    return options


engine = create_engine(build_database_url(), **engine_options())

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
