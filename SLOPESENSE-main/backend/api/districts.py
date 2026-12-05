"""
SlopeSense 2.0 District Endpoints (/api/v2/districts*)
"""

from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from database.connection import get_sqlite_connection

router = APIRouter(prefix="/api/v2/districts", tags=["Geography v2"])


@router.get("")
def list_districts(
    state_id: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(100, ge=1, le=500),
):
    conn = get_sqlite_connection()
    query = "SELECT * FROM districts WHERE 1=1"
    params = []
    if state_id:
        query += " AND LOWER(state_id) = ?"
        params.append(state_id.lower())
    if search:
        query += " AND LOWER(name) LIKE ?"
        params.append(f"%{search.lower()}%")
    query += " ORDER BY name ASC LIMIT ?;"
    params.append(limit)
    rows = [dict(r) for r in conn.execute(query, params).fetchall()]
    conn.close()
    return {"count": len(rows), "districts": rows}


@router.get("/{district_id}")
def get_district_detail(district_id: str):
    conn = get_sqlite_connection()
    row = conn.execute(
        "SELECT * FROM districts WHERE LOWER(district_id) = ? OR LOWER(name) LIKE ?;",
        (district_id.lower(), f"%{district_id.lower()}%"),
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail=f"District '{district_id}' not found.")

    dist = dict(row)
    state_row = conn.execute(
        "SELECT state_id, name, geo_zone, coverage_status, model_status FROM states WHERE state_id = ?;",
        (dist["state_id"],),
    ).fetchone()

    # Latest weather & rainfall for this district (if available)
    weather = conn.execute(
        "SELECT * FROM weather_observations WHERE district_id = ? ORDER BY observation_timestamp DESC LIMIT 1;",
        (dist["district_id"],),
    ).fetchone()
    rainfall = conn.execute(
        "SELECT * FROM rainfall_observations WHERE district_id = ? ORDER BY observation_timestamp DESC LIMIT 1;",
        (dist["district_id"],),
    ).fetchone()
    forecasts = [
        dict(f)
        for f in conn.execute(
            "SELECT * FROM weather_forecasts WHERE district_id = ? ORDER BY horizon_hours ASC;",
            (dist["district_id"],),
        ).fetchall()
    ]
    conn.close()

    dist["state"] = dict(state_row) if state_row else None
    dist["latest_weather"] = dict(weather) if weather else None
    dist["latest_rainfall"] = dict(rainfall) if rainfall else None
    dist["forecasts"] = forecasts
    return dist
