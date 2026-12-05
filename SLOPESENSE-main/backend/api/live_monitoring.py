"""
SlopeSense 2.0 Live Weather, Rainfall, Forecast & Ingestion Endpoints (/api/v2/live/*, /api/v2/sources*, /api/v2/ingestion/*)
Strictly separates Historical, Observed Live, and Forecast values with source, timestamp, unit, and status.
"""

import datetime
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, Depends

from database.connection import get_sqlite_connection
from services.freshness_service import get_all_sources_freshness, evaluate_source_freshness
from services.auth_service import require_role
from ingestion.imd_connector import IMDConnector, OpenMeteoLiveConnector
from ingestion.gpm_connector import GPMConnector
from ingestion.nrsc_connector import NRSCAtlasConnector

router = APIRouter(tags=["Live Monitoring & Ingestion v2"])


@router.get("/api/v2/live/weather")
def get_live_weather(
    state_id: Optional[str] = None,
    district_id: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
):
    conn = get_sqlite_connection()
    query = "SELECT * FROM weather_observations WHERE 1=1"
    params = []
    if state_id:
        query += " AND LOWER(state_id) = ?"
        params.append(state_id.lower())
    if district_id:
        query += " AND LOWER(district_id) = ?"
        params.append(district_id.lower())
    query += " ORDER BY observation_timestamp DESC LIMIT ?;"
    params.append(limit)
    rows = [dict(r) for r in conn.execute(query, params).fetchall()]
    conn.close()

    return {
        "mode": "LIVE_OBSERVED",
        "count": len(rows),
        "observations": rows,
        "freshness": evaluate_source_freshness("OPEN_METEO_LIVE"),
    }


@router.get("/api/v2/live/rainfall")
def get_live_rainfall(
    state_id: Optional[str] = None,
    district_id: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
):
    conn = get_sqlite_connection()
    query = "SELECT * FROM rainfall_observations WHERE 1=1"
    params = []
    if state_id:
        query += " AND LOWER(state_id) = ?"
        params.append(state_id.lower())
    if district_id:
        query += " AND LOWER(district_id) = ?"
        params.append(district_id.lower())
    query += " ORDER BY observation_timestamp DESC LIMIT ?;"
    params.append(limit)
    rows = [dict(r) for r in conn.execute(query, params).fetchall()]
    conn.close()
    return {"mode": "LIVE_OBSERVED", "unit": "mm", "count": len(rows), "rainfall": rows}


@router.get("/api/v2/live/conditions")
def get_live_conditions(
    state_id: Optional[str] = None,
    district_id: Optional[str] = None,
    refresh: bool = False,
):
    """
    Returns separated Observed Weather/Rainfall vs. Forecast (24h/48h/72h) for a state/district.
    If refresh=True and a district_id is given, fetches fresh live data from Open-Meteo.
    """
    conn = get_sqlite_connection()
    target_dist = None
    if district_id:
        target_dist = conn.execute(
            "SELECT * FROM districts WHERE LOWER(district_id) = ?;", (district_id.lower(),)
        ).fetchone()
    elif state_id:
        target_dist = conn.execute(
            "SELECT * FROM districts WHERE LOWER(state_id) = ? LIMIT 1;", (state_id.lower(),)
        ).fetchone()
    conn.close()

    if refresh and target_dist:
        OpenMeteoLiveConnector().sync_location(
            lat=target_dist["center_lat"],
            lon=target_dist["center_lon"],
            state_id=target_dist["state_id"],
            district_id=target_dist["district_id"],
            location_name=target_dist["name"],
        )

    conn = get_sqlite_connection()
    w_query = "SELECT * FROM weather_observations WHERE 1=1"
    r_query = "SELECT * FROM rainfall_observations WHERE 1=1"
    f_query = "SELECT * FROM weather_forecasts WHERE 1=1"
    params = []
    if target_dist:
        w_query += " AND district_id = ?"
        r_query += " AND district_id = ?"
        f_query += " AND district_id = ?"
        params.append(target_dist["district_id"])
    elif state_id:
        w_query += " AND LOWER(state_id) = ?"
        r_query += " AND LOWER(state_id) = ?"
        f_query += " AND LOWER(state_id) = ?"
        params.append(state_id.lower())

    latest_weather = conn.execute(w_query + " ORDER BY observation_timestamp DESC LIMIT 1;", params).fetchone()
    latest_rain = conn.execute(r_query + " ORDER BY observation_timestamp DESC LIMIT 1;", params).fetchone()
    forecasts = [dict(f) for f in conn.execute(f_query + " ORDER BY retrieved_at DESC, horizon_hours ASC LIMIT 3;", params).fetchall()]
    conn.close()

    return {
        "location": dict(target_dist) if target_dist else None,
        "observed_weather": dict(latest_weather) if latest_weather else None,
        "observed_rainfall": dict(latest_rain) if latest_rain else None,
        "forecasts": forecasts,
        "separation_note": "Observed weather/rainfall and 24h/48h/72h forecasts are strictly separated with independent timestamps.",
    }


@router.get("/api/v2/live/status")
def get_live_status():
    return {
        "sources": get_all_sources_freshness(),
        "checked_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }


@router.get("/api/v2/live/timeline")
def get_live_timeline(district_id: Optional[str] = None, limit: int = Query(24, ge=1, le=100)):
    conn = get_sqlite_connection()
    query = "SELECT observation_timestamp, source_id, rain_1h_mm, rain_24h_mm, rain_72h_mm, data_status FROM rainfall_observations"
    params = []
    if district_id:
        query += " WHERE LOWER(district_id) = ?"
        params.append(district_id.lower())
    query += " ORDER BY observation_timestamp DESC LIMIT ?;"
    params.append(limit)
    rows = [dict(r) for r in conn.execute(query, params).fetchall()]
    conn.close()
    return {"count": len(rows), "timeline": rows}


@router.get("/api/v2/sources")
def list_v2_sources():
    return {"sources": get_all_sources_freshness()}


@router.get("/api/v2/sources/{source_id}/health")
def get_source_health(source_id: str):
    return evaluate_source_freshness(source_id.upper())


@router.post("/api/v2/ingestion/run/{source}")
def run_ingestion_job(
    source: str,
    district_id: Optional[str] = None,
    _user: dict = Depends(require_role("authorized_officer", "admin")),
):
    src = source.upper()
    if src == "IMD":
        return IMDConnector().fetch_district_observations()
    if src == "GPM":
        return GPMConnector().sync_region()
    if src == "NRSC":
        return NRSCAtlasConnector().sync()
    if src == "OPEN_METEO":
        conn = get_sqlite_connection()
        d = conn.execute(
            "SELECT * FROM districts WHERE LOWER(district_id) = ?;" if district_id else "SELECT * FROM districts LIMIT 1;",
            (district_id.lower(),) if district_id else (),
        ).fetchone()
        conn.close()
        if not d:
            raise HTTPException(status_code=404, detail="Target district not found.")
        return OpenMeteoLiveConnector().sync_location(
            lat=d["center_lat"], lon=d["center_lon"],
            state_id=d["state_id"], district_id=d["district_id"], location_name=d["name"],
        )
    raise HTTPException(status_code=400, detail=f"Unknown ingestion source '{source}'. Supported: IMD, GPM, NRSC, OPEN_METEO.")


@router.get("/api/v2/ingestion/jobs")
def list_ingestion_jobs(limit: int = Query(50, ge=1, le=200)):
    conn = get_sqlite_connection()
    rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM ingestion_jobs ORDER BY started_at DESC LIMIT ?;", (limit,)
        ).fetchall()
    ]
    conn.close()
    return {"count": len(rows), "jobs": rows}
