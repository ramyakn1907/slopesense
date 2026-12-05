"""
SlopeSense 2.0 Database Package
"""
from .connection import (
    get_sqlite_connection,
    get_postgres_connection,
    is_postgres_configured,
    get_db_status,
    SQLITE_DB_PATH,
)
from .models import init_v2_sqlite_schema
