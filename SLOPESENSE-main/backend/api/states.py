"""
SlopeSense 2.0 National States & Union Territories Endpoints (/api/v2/states*)
"""

from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from database.connection import get_sqlite_connection

router = APIRouter(prefix="/api/v2/states", tags=["Geography v2"])


@router.get("")
def list_all_states(
    geo_zone: Optional[str] = None,
    coverage_status: Optional[str] = None,
    search: Optional[str] = None,
):
    conn = get_sqlite_connection()
    query = "SELECT * FROM states WHERE 1=1"
    params = []
    if geo_zone:
        query += " AND UPPER(geo_zone) = ?"
        params.append(geo_zone.upper())
    if coverage_status:
        query += " AND UPPER(coverage_status) = ?"
        params.append(coverage_status.upper())
    if search:
        query += " AND (LOWER(name) LIKE ? OR LOWER(capital) LIKE ?)"
        like = f"%{search.lower()}%"
        params.extend([like, like])
    query += " ORDER BY CASE coverage_status WHEN 'VALIDATED_PREDICTION_AVAILABLE' THEN 1 WHEN 'HISTORICAL_DATA_AVAILABLE' THEN 2 WHEN 'MODEL_CALIBRATION_PENDING' THEN 3 ELSE 4 END, name ASC;"

    states = [dict(r) for r in conn.execute(query, params).fetchall()]

    # Attach live counts per state
    ls_rows = conn.execute("SELECT LOWER(state) as st, COUNT(*) as cnt FROM landslide_events GROUP BY LOWER(state);").fetchall()
    ls_map = {r["st"]: r["cnt"] for r in ls_rows if r["st"]}

    dist_rows = conn.execute("SELECT state_id, COUNT(*) as cnt FROM districts GROUP BY state_id;").fetchall()
    dist_map = {r["state_id"]: r["cnt"] for r in dist_rows}

    slope_rows = conn.execute("SELECT LOWER(state) as st, COUNT(*) as cnt FROM monitored_slopes GROUP BY LOWER(state);").fetchall()
    slope_map = {r["st"]: r["cnt"] for r in slope_rows if r["st"]}

    conn.close()

    for s in states:
        s["nrsc_covered"] = bool(s["nrsc_covered"])
        s["historical_landslides_count"] = ls_map.get(s["name"].lower(), 0)
        s["districts_count"] = dist_map.get(s["state_id"], 0)
        s["monitored_slopes_count"] = slope_map.get(s["name"].lower(), 0)

    return {"count": len(states), "states": states}


@router.get("/{state_id}")
def get_state_detail(state_id: str):
    conn = get_sqlite_connection()
    row = conn.execute(
        "SELECT * FROM states WHERE LOWER(state_id) = ? OR LOWER(name) = ?;",
        (state_id.lower(), state_id.lower()),
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail=f"State or UT '{state_id}' not found.")

    state_dict = dict(row)
    state_dict["nrsc_covered"] = bool(state_dict["nrsc_covered"])

    districts = [
        dict(d)
        for d in conn.execute(
            "SELECT * FROM districts WHERE state_id = ? ORDER BY name ASC;",
            (state_dict["state_id"],),
        ).fetchall()
    ]
    ls_cnt = conn.execute(
        "SELECT COUNT(*) FROM landslide_events WHERE LOWER(state) = ?;",
        (state_dict["name"].lower(),),
    ).fetchone()[0]
    slopes = [
        dict(sl)
        for sl in conn.execute(
            "SELECT * FROM monitored_slopes WHERE LOWER(state) = ?;",
            (state_dict["name"].lower(),),
        ).fetchall()
    ]
    conn.close()

    state_dict["historical_landslides_count"] = ls_cnt
    state_dict["districts"] = districts
    state_dict["monitored_slopes"] = slopes
    return state_dict
