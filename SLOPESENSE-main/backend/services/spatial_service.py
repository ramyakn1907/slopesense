"""
SlopeSense 2.0 Spatial Service
- Seeds all 36 Indian States & UTs and representative districts into SQLite
- Generates viewport-scoped multi-resolution spatial risk grid cells (7500m, 1000m, 250m)
  on demand without running expensive nationwide precomputation
- Provides bounding-box & proximity spatial queries
"""

import datetime
import math
from typing import List, Dict, Any, Optional

from database.connection import get_sqlite_connection
from data.india_registry import INDIA_STATES_AND_UTS


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def seed_national_geography() -> Dict[str, int]:
    """Idempotently seeds all 28 States + 8 UTs and their districts into SQLite."""
    conn = get_sqlite_connection()
    c = conn.cursor()
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()

    states_upserted = 0
    districts_upserted = 0

    # Query existing landslide event counts per state name
    ls_rows = c.execute("SELECT state, COUNT(*) as cnt FROM landslide_events GROUP BY state;").fetchall()
    ls_counts = {(r["state"] or "").lower(): r["cnt"] for r in ls_rows}

    for st in INDIA_STATES_AND_UTS:
        c.execute(
            """
            INSERT INTO states (
                state_id, name, state_type, capital, geo_zone,
                center_lat, center_lon, min_lat, max_lat, min_lon, max_lon,
                area_km2, coverage_status, model_status, nrsc_covered, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(state_id) DO UPDATE SET
                name = excluded.name,
                geo_zone = excluded.geo_zone,
                coverage_status = excluded.coverage_status,
                model_status = excluded.model_status,
                nrsc_covered = excluded.nrsc_covered,
                updated_at = excluded.updated_at;
            """,
            (
                st["state_id"], st["name"], st["state_type"], st["capital"], st["geo_zone"],
                st["center_lat"], st["center_lon"], st["min_lat"], st["max_lat"],
                st["min_lon"], st["max_lon"], st["area_km2"],
                st["coverage_status"], st["model_status"], 1 if st["nrsc_covered"] else 0, now,
            ),
        )
        states_upserted += 1

        state_ls = ls_counts.get(st["name"].lower(), 0)
        for idx, dist in enumerate(st.get("districts", [])):
            # Distribute historical count only where verified in DB; do not fabricate
            dist_ls = state_ls if (idx == 0 and len(st["districts"]) == 1) else 0
            c.execute(
                """
                INSERT INTO districts (
                    district_id, state_id, name, center_lat, center_lon,
                    min_lat, max_lat, min_lon, max_lon, geo_zone,
                    coverage_status, historical_landslides, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(district_id) DO UPDATE SET
                    name = excluded.name,
                    geo_zone = excluded.geo_zone,
                    coverage_status = excluded.coverage_status,
                    updated_at = excluded.updated_at;
                """,
                (
                    dist["id"], st["state_id"], dist["name"], dist["lat"], dist["lon"],
                    dist["lat"] - 0.15, dist["lat"] + 0.15,
                    dist["lon"] - 0.15, dist["lon"] + 0.15,
                    st["geo_zone"], st["coverage_status"], dist_ls, now,
                ),
            )
            districts_upserted += 1

    conn.commit()
    conn.close()
    return {"states_upserted": states_upserted, "districts_upserted": districts_upserted}


def generate_viewport_risk_grid(
    min_lat: float,
    max_lat: float,
    min_lon: float,
    max_lon: float,
    resolution_m: int = 7500,
    max_cells: int = 200,
) -> List[Dict[str, Any]]:
    """
    Generates a viewport-scoped multi-resolution spatial grid for India-wide map rendering.
    Resolution tiers:
      - National overview: 5000-10000m (default 7500m)
      - Regional assessment: ~1000m
      - Priority district: ~250m
    Enriches cells with actual DB landslide / monitored slope density inside each cell.
    Never fabricates validated probabilities for uncalibrated regions.
    """
    # Clamp to India geographic envelope
    min_lat = max(6.5, min(37.5, min_lat))
    max_lat = max(min_lat + 0.01, min(37.5, max_lat))
    min_lon = max(68.0, min(97.5, min_lon))
    max_lon = max(min_lon + 0.01, min(97.5, max_lon))

    deg_step = max(0.0022, resolution_m / 111000.0)
    lat_steps = max(1, min(20, int((max_lat - min_lat) / deg_step)))
    lon_steps = max(1, min(20, int((max_lon - min_lon) / deg_step)))

    conn = get_sqlite_connection()
    c = conn.cursor()
    events = c.execute(
        """
        SELECT latitude, longitude FROM landslide_events
        WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?;
        """,
        (min_lat, max_lat, min_lon, max_lon),
    ).fetchall()
    slopes = c.execute(
        """
        SELECT latitude, longitude, risk_score, susceptibility_score, hazard_level
        FROM monitored_slopes
        WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?;
        """,
        (min_lat, max_lat, min_lon, max_lon),
    ).fetchall()
    states = c.execute("SELECT state_id, name, geo_zone, coverage_status, min_lat, max_lat, min_lon, max_lon FROM states;").fetchall()
    conn.close()

    cells: List[Dict[str, Any]] = []
    actual_lat_step = (max_lat - min_lat) / lat_steps
    actual_lon_step = (max_lon - min_lon) / lon_steps

    for i in range(lat_steps):
        c_min_lat = min_lat + i * actual_lat_step
        c_max_lat = c_min_lat + actual_lat_step
        c_lat = (c_min_lat + c_max_lat) / 2.0

        for j in range(lon_steps):
            if len(cells) >= max_cells:
                break
            c_min_lon = min_lon + j * actual_lon_step
            c_max_lon = c_min_lon + actual_lon_step
            c_lon = (c_min_lon + c_max_lon) / 2.0

            ev_count = sum(
                1 for e in events
                if c_min_lat <= e["latitude"] <= c_max_lat and c_min_lon <= e["longitude"] <= c_max_lon
            )
            cell_slopes = [
                s for s in slopes
                if c_min_lat <= s["latitude"] <= c_max_lat and c_min_lon <= s["longitude"] <= c_max_lon
            ]

            matched_state = None
            for st in states:
                if st["min_lat"] <= c_lat <= st["max_lat"] and st["min_lon"] <= c_lon <= st["max_lon"]:
                    matched_state = st
                    break

            if not matched_state and ev_count == 0 and not cell_slopes:
                continue

            max_risk = max((s["risk_score"] or 0.0) for s in cell_slopes) if cell_slopes else None
            if max_risk is not None:
                cat = "CRITICAL" if max_risk >= 0.8 else ("HIGH" if max_risk >= 0.65 else ("MODERATE" if max_risk >= 0.4 else "LOW"))
                data_status = "VALIDATED_PREDICTION_AVAILABLE"
            elif ev_count > 0:
                cat = "HISTORICAL_HOTSPOT"
                data_status = "HISTORICAL_DATA_AVAILABLE"
            else:
                cat = "UNASSESSED"
                data_status = matched_state["coverage_status"] if matched_state else "INSUFFICIENT_DATA"

            cells.append({
                "cell_id": f"G_{resolution_m}_{round(c_lat, 3)}_{round(c_lon, 3)}",
                "resolution_m": resolution_m,
                "center_lat": round(c_lat, 5),
                "center_lon": round(c_lon, 5),
                "bounds": [
                    [round(c_min_lat, 5), round(c_min_lon, 5)],
                    [round(c_max_lat, 5), round(c_max_lon, 5)],
                ],
                "state_id": matched_state["state_id"] if matched_state else None,
                "state_name": matched_state["name"] if matched_state else None,
                "geo_zone": matched_state["geo_zone"] if matched_state else None,
                "historical_events_in_cell": ev_count,
                "monitored_slopes_in_cell": len(cell_slopes),
                "risk_score": round(max_risk, 4) if max_risk is not None else None,
                "risk_category": cat,
                "data_status": data_status,
            })

    return cells
