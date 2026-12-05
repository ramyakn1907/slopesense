"""
SlopeSense 2.0 Database Connection & Dual-Backend Support
Supports both SQLite (local/zero-config) and PostgreSQL + PostGIS (production via DATABASE_URL).
"""

import os
import sqlite3
from typing import Optional

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)
DATA_DIR = os.path.join(PROJECT_ROOT, "SlopeSense_Data")
SQLITE_DB_PATH = os.getenv(
    "SLOPESENSE_SQLITE_PATH",
    os.path.join(DATA_DIR, "processed", "slopesense.db"),
)
DATABASE_URL = os.getenv("DATABASE_URL", "")


def is_postgres_configured() -> bool:
    return DATABASE_URL.startswith("postgres://") or DATABASE_URL.startswith("postgresql://")


def get_sqlite_connection() -> sqlite3.Connection:
    os.makedirs(os.path.dirname(SQLITE_DB_PATH), exist_ok=True)
    conn = sqlite3.connect(SQLITE_DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def get_postgres_connection():
    if not is_postgres_configured():
        raise RuntimeError("DATABASE_URL is not configured for PostgreSQL.")
    try:
        import psycopg2
        import psycopg2.extras
    except ImportError as exc:
        raise RuntimeError(
            "psycopg2-binary is required for PostgreSQL connections. Install it via pip."
        ) from exc
    return psycopg2.connect(DATABASE_URL, cursor_factory=psycopg2.extras.RealDictCursor)


def get_db_status() -> dict:
    return {
        "active_engine": "postgresql+postgis" if is_postgres_configured() else "sqlite",
        "sqlite_path": SQLITE_DB_PATH,
        "sqlite_exists": os.path.exists(SQLITE_DB_PATH),
        "postgres_configured": is_postgres_configured(),
    }
