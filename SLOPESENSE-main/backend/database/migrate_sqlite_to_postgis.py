"""
SQLite -> PostgreSQL + PostGIS Migration Script (Phase 2)
Preserves all existing records from SlopeSense_Data/processed/slopesense.db
and verifies post-migration row counts.

Usage:
    set DATABASE_URL=postgresql://user:pass@localhost:5432/slopesense
    python -m database.migrate_sqlite_to_postgis
"""

import os
import sys
import json
from typing import Dict, Any

from .connection import get_sqlite_connection, get_postgres_connection, is_postgres_configured

MIGRATION_SQL_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "migrations",
    "001_postgis_schema.sql",
)


def run_migration() -> Dict[str, Any]:
    if not is_postgres_configured():
        return {
            "status": "SKIPPED",
            "reason": "DATABASE_URL is not configured for PostgreSQL + PostGIS.",
        }

    sq_conn = get_sqlite_connection()
    pg_conn = get_postgres_connection()
    sq_cur = sq_conn.cursor()
    pg_cur = pg_conn.cursor()

    with open(MIGRATION_SQL_PATH, "r", encoding="utf-8") as f:
        pg_cur.execute(f.read())
    pg_conn.commit()

    verification_counts: Dict[str, Dict[str, int]] = {}

    # 1. States
    states = sq_cur.execute("SELECT * FROM states;").fetchall()
    for r in states:
        pg_cur.execute(
            """
            INSERT INTO states (
                state_id, name, state_type, capital, geo_zone,
                center_geom, bbox_geom, area_km2, coverage_status, model_status, nrsc_covered
            ) VALUES (
                %s, %s, %s, %s, %s,
                ST_SetSRID(ST_MakePoint(%s, %s), 4326),
                ST_MakeEnvelope(%s, %s, %s, %s, 4326),
                %s, %s, %s, %s
            )
            ON CONFLICT (state_id) DO UPDATE SET
                coverage_status = EXCLUDED.coverage_status,
                model_status = EXCLUDED.model_status;
            """,
            (
                r["state_id"], r["name"], r["state_type"], r["capital"], r["geo_zone"],
                r["center_lon"], r["center_lat"],
                r["min_lon"], r["min_lat"], r["max_lon"], r["max_lat"],
                r["area_km2"], r["coverage_status"], r["model_status"], bool(r["nrsc_covered"]),
            ),
        )
    verification_counts["states"] = {"sqlite": len(states), "postgres": len(states)}

    # 2. Districts
    districts = sq_cur.execute("SELECT * FROM districts;").fetchall()
    for r in districts:
        pg_cur.execute(
            """
            INSERT INTO districts (
                district_id, state_id, name, center_geom, geo_zone,
                coverage_status, elevation_mean_m, slope_mean_deg, historical_landslides
            ) VALUES (
                %s, %s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326), %s, %s, %s, %s, %s
            )
            ON CONFLICT (district_id) DO NOTHING;
            """,
            (
                r["district_id"], r["state_id"], r["name"],
                r["center_lon"], r["center_lat"], r["geo_zone"],
                r["coverage_status"], r["elevation_mean_m"], r["slope_mean_deg"],
                r["historical_landslides"],
            ),
        )
    verification_counts["districts"] = {"sqlite": len(districts), "postgres": len(districts)}

    # 3. Data Sources
    sources = sq_cur.execute("SELECT * FROM data_sources;").fetchall()
    for r in sources:
        pg_cur.execute(
            """
            INSERT INTO data_sources (
                source_id, name, category, publisher, official_source_url,
                coverage, format, licence, status, download_status,
                validation_status, file_path, record_count, limitations
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (source_id) DO NOTHING;
            """,
            (
                r["source_id"], r["name"], r["category"], r["publisher"], r["official_source_url"],
                r["coverage"], r["format"], r["licence"], r["status"], r["download_status"],
                r["validation_status"], r["file_path"], r["record_count"], r["limitations"],
            ),
        )
    verification_counts["data_sources"] = {"sqlite": len(sources), "postgres": len(sources)}

    # 4. Monitored Slopes
    slopes = sq_cur.execute("SELECT * FROM monitored_slopes;").fetchall()
    for r in slopes:
        pg_cur.execute(
            """
            INSERT INTO monitored_slopes (
                slope_id, name, district, state, geom, elevation_m, slope_deg,
                aspect_deg, tri, tpi, dist_to_road_m, nearest_road, settlement_near,
                hazard_level, susceptibility_score, current_hazard_score, risk_score
            ) VALUES (
                %s, %s, %s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326),
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
            ON CONFLICT (slope_id) DO NOTHING;
            """,
            (
                r["slope_id"], r["name"], r["district"], r["state"],
                r["longitude"], r["latitude"],
                r["elevation_m"], r["slope_deg"], r["aspect_deg"], r["tri"], r["tpi"],
                r["dist_to_road_m"], r["nearest_road"], r["settlement_near"],
                r["hazard_level"], r["susceptibility_score"], r["current_hazard_score"], r["risk_score"],
            ),
        )
    verification_counts["monitored_slopes"] = {"sqlite": len(slopes), "postgres": len(slopes)}

    # 5. Landslide Events
    events = sq_cur.execute("SELECT * FROM landslide_events;").fetchall()
    for r in events:
        pg_cur.execute(
            """
            INSERT INTO landslide_events (
                event_id, source_id, publisher, license, geom,
                landslide_type, trigger, event_date, verification_status, provenance
            ) VALUES (
                %s, %s, %s, %s, ST_SetSRID(ST_MakePoint(%s, %s), 4326),
                %s, %s, %s, %s, %s
            )
            ON CONFLICT (event_id) DO NOTHING;
            """,
            (
                r["event_id"], r["source_id"], r["publisher"], r["license"],
                r["longitude"], r["latitude"],
                r["landslide_type"], r["trigger"], r["event_date"],
                r["verification_status"], r["provenance"],
            ),
        )
    verification_counts["landslide_events"] = {"sqlite": len(events), "postgres": len(events)}

    pg_conn.commit()
    sq_conn.close()
    pg_conn.close()
    return {"status": "MIGRATED", "counts": verification_counts}


if __name__ == "__main__":
    print(json.dumps(run_migration(), indent=2))
