"""
SlopeSense 2.0 National Overview & Risk Map Endpoints (/api/v2/national/*)
"""

import datetime
from typing import Optional
from fastapi import APIRouter, Query

from database.connection import get_sqlite_connection, get_db_status
from services.spatial_service import generate_viewport_risk_grid

router = APIRouter(prefix="/api/v2/national", tags=["National Intelligence v2"])


@router.get("/overview")
def get_national_overview():
    conn = get_sqlite_connection()
    c = conn.cursor()

    total_states = c.execute("SELECT COUNT(*) FROM states WHERE state_type = 'STATE';").fetchone()[0]
    total_uts = c.execute("SELECT COUNT(*) FROM states WHERE state_type = 'UNION_TERRITORY';").fetchone()[0]
    total_districts = c.execute("SELECT COUNT(*) FROM districts;").fetchone()[0]
    validated_states = c.execute(
        "SELECT COUNT(*) FROM states WHERE coverage_status = 'VALIDATED_PREDICTION_AVAILABLE';"
    ).fetchone()[0]
    historical_states = c.execute(
        "SELECT COUNT(*) FROM states WHERE coverage_status = 'HISTORICAL_DATA_AVAILABLE';"
    ).fetchone()[0]
    nrsc_states = c.execute("SELECT COUNT(*) FROM states WHERE nrsc_covered = 1;").fetchone()[0]

    total_events = c.execute("SELECT COUNT(*) FROM landslide_events;").fetchone()[0]
    total_slopes = c.execute("SELECT COUNT(*) FROM monitored_slopes;").fetchone()[0]
    active_alerts = c.execute(
        "SELECT COUNT(*) FROM alerts WHERE workflow_status != 'RESOLVED';"
    ).fetchone()[0]
    issued_warnings = c.execute(
        "SELECT COUNT(*) FROM alerts WHERE workflow_status = 'ISSUED';"
    ).fetchone()[0]
    pending_reports = c.execute(
        "SELECT COUNT(*) FROM citizen_reports WHERE verification_status = 'UNVERIFIED';"
    ).fetchone()[0]

    zone_rows = c.execute(
        """
        SELECT geo_zone, COUNT(*) as state_count,
               SUM(CASE WHEN coverage_status = 'VALIDATED_PREDICTION_AVAILABLE' THEN 1 ELSE 0 END) as validated_count
        FROM states
        GROUP BY geo_zone;
        """
    ).fetchall()

    conn.close()

    return {
        "platform": "SlopeSense 2.0",
        "scope": "India-Wide National Landslide Intelligence",
        "geography": {
            "states_registered": total_states,
            "union_territories_registered": total_uts,
            "total_admin_entities": total_states + total_uts,
            "districts_registered": total_districts,
            "validated_prediction_states": validated_states,
            "historical_data_states": historical_states,
            "nrsc_atlas_covered_states": nrsc_states,
        },
        "operational_metrics": {
            "historical_landslide_events": total_events,
            "monitored_slopes": total_slopes,
            "active_alert_candidates": active_alerts,
            "official_issued_warnings": issued_warnings,
            "unverified_citizen_reports": pending_reports,
        },
        "regional_zones": [dict(r) for r in zone_rows],
        "honest_disclosure": (
            "National administrative coverage includes all 28 States and 8 Union Territories. "
            "Validated ML prediction is currently calibrated only for Sikkim; other regions "
            "report historical/terrain status or MODEL_CALIBRATION_PENDING."
        ),
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }


@router.get("/risk-map")
def get_national_risk_map(
    min_lat: float = Query(6.5, ge=5.0, le=38.0),
    max_lat: float = Query(37.5, ge=5.0, le=38.0),
    min_lon: float = Query(68.0, ge=67.0, le=98.0),
    max_lon: float = Query(97.5, ge=67.0, le=98.0),
    resolution_m: int = Query(7500, ge=250, le=25000),
    max_cells: int = Query(180, ge=10, le=500),
    state_id: Optional[str] = None,
):
    if state_id:
        conn = get_sqlite_connection()
        row = conn.execute("SELECT min_lat, max_lat, min_lon, max_lon FROM states WHERE state_id = ?;", (state_id,)).fetchone()
        conn.close()
        if row:
            min_lat, max_lat, min_lon, max_lon = row["min_lat"], row["max_lat"], row["min_lon"], row["max_lon"]

    cells = generate_viewport_risk_grid(
        min_lat=min_lat,
        max_lat=max_lat,
        min_lon=min_lon,
        max_lon=max_lon,
        resolution_m=resolution_m,
        max_cells=max_cells,
    )
    return {
        "viewport": {"min_lat": min_lat, "max_lat": max_lat, "min_lon": min_lon, "max_lon": max_lon},
        "resolution_m": resolution_m,
        "cell_count": len(cells),
        "cells": cells,
    }


@router.get("/alerts")
def get_national_alerts(
    severity: Optional[str] = None,
    workflow_status: Optional[str] = None,
    limit: int = Query(100, ge=1, le=500),
):
    conn = get_sqlite_connection()
    query = "SELECT * FROM alerts WHERE 1=1"
    params = []
    if severity:
        query += " AND severity = ?"
        params.append(severity.upper())
    if workflow_status:
        query += " AND workflow_status = ?"
        params.append(workflow_status.upper())
    query += " ORDER BY created_at DESC LIMIT ?;"
    params.append(limit)
    rows = [dict(r) for r in conn.execute(query, params).fetchall()]
    conn.close()
    for r in rows:
        r["alert_tier"] = "OFFICIAL_WARNING" if r.get("workflow_status") == "ISSUED" else (
            "INTERNAL_OPERATIONAL_ALERT" if r.get("workflow_status") in ("REVIEWED", "ACKNOWLEDGED", "ESCALATED") else "AI_RISK_CANDIDATE"
        )
    return {"count": len(rows), "alerts": rows}


@router.get("/data-health")
def get_national_data_health():
    from services.freshness_service import get_all_sources_freshness
    return {
        "database": get_db_status(),
        "sources": get_all_sources_freshness(),
        "checked_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }
