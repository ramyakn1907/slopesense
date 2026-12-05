"""
SlopeSense 2.0 Satellite Intelligence Endpoints (/api/v2/satellite/*)
Supports scene catalog search by state/district/date, Sentinel-1 & Sentinel-2 metadata,
change candidates, deformation observations, and async background STAC indexing.
"""

from typing import Optional
from fastapi import APIRouter, BackgroundTasks, Query
from pydantic import BaseModel

from database.connection import get_sqlite_connection
from ingestion.sentinel1_connector import Sentinel1Connector
from ingestion.sentinel2_connector import Sentinel2Connector

router = APIRouter(prefix="/api/v2/satellite", tags=["Satellite Intelligence v2"])


class SatelliteSearchJobRequest(BaseModel):
    state_id: str = "sikkim"
    district_id: Optional[str] = None
    max_cloud_pct: float = 35.0


def _run_stac_sync(state_id: str, district_id: Optional[str], max_cloud_pct: float):
    conn = get_sqlite_connection()
    row = conn.execute("SELECT min_lat, max_lat, min_lon, max_lon FROM states WHERE state_id = ?;", (state_id,)).fetchone()
    conn.close()
    if not row:
        return
    Sentinel1Connector().search_scenes(row["min_lat"], row["max_lat"], row["min_lon"], row["max_lon"], state_id, district_id, limit=5)
    Sentinel2Connector().search_scenes(row["min_lat"], row["max_lat"], row["min_lon"], row["max_lon"], max_cloud_pct, state_id, district_id, limit=5)


@router.post("/search")
def trigger_satellite_search(req: SatelliteSearchJobRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(_run_stac_sync, req.state_id, req.district_id, req.max_cloud_pct)
    return {
        "status": "QUEUED",
        "message": f"Background STAC search queued for Sentinel-1 & Sentinel-2 in '{req.state_id}'.",
    }


@router.get("/scenes")
def list_satellite_scenes(
    state_id: Optional[str] = None,
    satellite: Optional[str] = None,
    max_cloud_pct: Optional[float] = None,
    limit: int = Query(50, ge=1, le=200),
):
    conn = get_sqlite_connection()
    # Combine v2 satellite_observations and v1 satellite_matches
    q2 = "SELECT obs_id as id, satellite, sensor, product_id, state_id, acq_timestamp, processing_timestamp, cloud_cover_pct, processing_status, quality_status, asset_url, preview_url, provenance FROM satellite_observations WHERE 1=1"
    p2 = []
    if state_id:
        q2 += " AND LOWER(state_id) = ?"
        p2.append(state_id.lower())
    if satellite:
        q2 += " AND LOWER(satellite) LIKE ?"
        p2.append(f"%{satellite.lower()}%")
    if max_cloud_pct is not None:
        q2 += " AND (cloud_cover_pct IS NULL OR cloud_cover_pct <= ?)"
        p2.append(max_cloud_pct)
    q2 += " ORDER BY acq_timestamp DESC LIMIT ?;"
    p2.append(limit)
    v2_rows = [dict(r) for r in conn.execute(q2, p2).fetchall()]

    q1 = "SELECT id, satellite, sensor, product_id, state as state_id, acq_date as acq_timestamp, cloud_cover_pct, usability as quality_status, asset_url, provenance FROM satellite_matches WHERE 1=1"
    p1 = []
    if state_id:
        q1 += " AND LOWER(state) LIKE ?"
        p1.append(f"%{state_id.lower().replace('_', ' ')}%")
    if max_cloud_pct is not None:
        q1 += " AND (cloud_cover_pct IS NULL OR cloud_cover_pct <= ?)"
        p1.append(max_cloud_pct)
    q1 += " ORDER BY acq_date DESC LIMIT ?;"
    p1.append(limit)
    v1_rows = [dict(r) for r in conn.execute(q1, p1).fetchall()]
    conn.close()

    return {
        "count": len(v2_rows) + len(v1_rows),
        "live_stac_scenes": v2_rows,
        "historical_event_scenes": v1_rows,
    }


@router.get("/observations")
def list_satellite_observations(limit: int = Query(50, ge=1, le=200)):
    conn = get_sqlite_connection()
    rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM satellite_observations ORDER BY acq_timestamp DESC LIMIT ?;", (limit,)
        ).fetchall()
    ]
    conn.close()
    return {"count": len(rows), "observations": rows}


@router.get("/changes")
def list_change_candidates():
    conn = get_sqlite_connection()
    rows = [dict(r) for r in conn.execute("SELECT * FROM change_candidates;").fetchall()]
    conn.close()
    return {"count": len(rows), "candidates": rows}


@router.get("/deformation")
def list_deformation_observations(state_id: Optional[str] = None, limit: int = 50):
    conn = get_sqlite_connection()
    q = "SELECT * FROM deformation_observations"
    p = []
    if state_id:
        q += " WHERE LOWER(state_id) = ?"
        p.append(state_id.lower())
    q += " ORDER BY processed_at DESC LIMIT ?;"
    p.append(limit)
    rows = [dict(r) for r in conn.execute(q, p).fetchall()]
    conn.close()
    return {
        "count": len(rows),
        "observations": rows,
        "disclaimer": "Deformation observations are only populated when validated InSAR processing completes; unverified backscatter changes are never labeled as confirmed landslides.",
    }
