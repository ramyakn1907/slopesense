"""
SlopeSense 2.0 National Impact Assessment & Topological Routing (/api/v2/impact/*)
Replaces hardcoded detour constants with real OSM graph routing and spatial proximity queries.
"""

from typing import Optional
from fastapi import APIRouter
from pydantic import BaseModel, Field

from database.connection import get_sqlite_connection
from services.spatial_service import haversine_m
from routing import find_shortest_route

router = APIRouter(prefix="/api/v2/impact", tags=["Disaster Response & Impact v2"])


class NationalImpactRequest(BaseModel):
    latitude: float = Field(..., ge=6.5, le=37.5)
    longitude: float = Field(..., ge=68.0, le=97.5)
    buffer_meters: float = Field(2500.0, ge=100, le=25000)
    dest_lat: Optional[float] = None
    dest_lon: Optional[float] = None
    avoid_hazards: bool = True


@router.post("/assess")
def assess_national_impact(req: NationalImpactRequest):
    conn = get_sqlite_connection()
    # Bounding-box prefilter (~1 deg = 111 km) to avoid full-table Haversine scans
    deg_buf = (req.buffer_meters * 1.6) / 111000.0
    facilities = [
        dict(r)
        for r in conn.execute(
            """
            SELECT * FROM critical_infrastructure
            WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?;
            """,
            (req.latitude - deg_buf, req.latitude + deg_buf, req.longitude - deg_buf, req.longitude + deg_buf),
        ).fetchall()
    ]
    settlements = [
        dict(r)
        for r in conn.execute(
            """
            SELECT * FROM settlements
            WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?;
            """,
            (req.latitude - deg_buf, req.latitude + deg_buf, req.longitude - deg_buf, req.longitude + deg_buf),
        ).fetchall()
    ]
    conn.close()

    exposed_facilities = []
    for f in facilities:
        d = haversine_m(req.latitude, req.longitude, f["latitude"], f["longitude"])
        if d <= req.buffer_meters:
            f["distance_m"] = round(d, 1)
            f["exposure_level"] = "DIRECT_CORRIDOR" if d <= 500 else "SECONDARY_PROXIMITY"
            exposed_facilities.append(f)
    exposed_facilities.sort(key=lambda x: x["distance_m"])

    exposed_settlements = []
    for s in settlements:
        d = haversine_m(req.latitude, req.longitude, s["latitude"], s["longitude"])
        if d <= req.buffer_meters * 1.5:
            s["distance_m"] = round(d, 1)
            exposed_settlements.append(s)
    exposed_settlements.sort(key=lambda x: x["distance_m"])

    route_analysis = None
    if req.dest_lat is not None and req.dest_lon is not None:
        route_analysis = find_shortest_route(
            req.latitude, req.longitude, req.dest_lat, req.dest_lon, avoid_hazards=req.avoid_hazards
        )

    return {
        "assessment_point": {"latitude": req.latitude, "longitude": req.longitude},
        "buffer_meters": req.buffer_meters,
        "exposed_facilities_count": len(exposed_facilities),
        "exposed_facilities": exposed_facilities,
        "exposed_settlements_count": len(exposed_settlements),
        "exposed_settlements": exposed_settlements,
        "route_analysis": route_analysis,
        "methodology": "Viewport/bbox prefiltered spatial proximity + Dijkstra OSM road network routing (no hardcoded detours).",
    }
