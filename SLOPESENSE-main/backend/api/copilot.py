"""
SlopeSense 2.0 India-Wide Evidence-Based Disaster Copilot (/api/v2/copilot/query)
Retrieves actual records from:
- National states & districts registry
- Historical landslide inventory
- Live weather, rainfall, and forecasts
- Freshness & reliability service
- Satellite observations & change candidates
- Active alerts & monitored slopes
Never invents a landslide event or claims an official warning exists without DB evidence.
"""

import datetime
from typing import Optional, List, Dict, Any
from fastapi import APIRouter
from pydantic import BaseModel, Field

from database.connection import get_sqlite_connection
from services.freshness_service import get_all_sources_freshness

router = APIRouter(prefix="/api/v2/copilot", tags=["AI Disaster Copilot v2"])


class CopilotV2Request(BaseModel):
    query: str = Field(..., min_length=2)
    state_id: Optional[str] = None
    district_id: Optional[str] = None


@router.post("/query")
def query_copilot_v2(req: CopilotV2Request):
    q = req.query.strip()
    ql = q.lower()
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    conn = get_sqlite_connection()

    sources_cited: List[str] = []
    missing_info: List[str] = []
    evidence: Dict[str, Any] = {}

    # 1. Freshness / Stale Weather Query
    if any(k in ql for k in ("stale", "freshness", "data health", "weather data", "unavailable", "status")):
        freshness = get_all_sources_freshness()
        degraded = [s for s in freshness if s["degraded"]]
        sources_cited.append("Freshness Service (ingestion_jobs, rainfall_observations, satellite_observations)")
        evidence["sources_health"] = freshness
        lines = [
            f"• **{s['name']} (`{s['source_id']}`)**: Status `{s['status']}`"
            + (f" — Age: {s['age_minutes']} min" if s["age_minutes"] is not None else " — No live records ingested yet")
            for s in freshness
        ]
        answer = (
            f"**National Data Freshness & Source Status ({len(degraded)}/{len(freshness)} degraded or unconfigured):**\n\n"
            + "\n".join(lines)
        )
        conn.close()
        return {
            "query": q,
            "location": "All India",
            "observation_time": now,
            "answer": answer,
            "evidence": evidence,
            "sources_cited": sources_cited,
            "prediction_status": "DIAGNOSTIC_ONLY",
            "uncertainty": "Live external APIs require credentials (IMD/Earthdata) or explicit sync runs.",
            "missing_information": [s["source_id"] for s in degraded],
        }

    # 2. Satellite Change Query
    if any(k in ql for k in ("satellite", "sentinel", "sar", "change", "scar")):
        scenes = [
            dict(r)
            for r in conn.execute(
                "SELECT satellite, sensor, product_id, state_id, acq_timestamp, cloud_cover_pct, quality_status FROM satellite_observations ORDER BY acq_timestamp DESC LIMIT 5;"
            ).fetchall()
        ]
        changes = [dict(r) for r in conn.execute("SELECT * FROM change_candidates;").fetchall()]
        sources_cited.extend(["Database: satellite_observations", "Database: change_candidates"])
        evidence["recent_scenes"] = scenes
        evidence["change_candidates"] = changes

        if not scenes and not changes:
            missing_info.append("No live Sentinel-1/2 scenes synced yet; run POST /api/v2/satellite/search.")
        answer = (
            f"**Satellite Intelligence Summary:**\n"
            f"• Live STAC Scenes Catalogued: **{len(scenes)}**\n"
            f"• Landscape Change Candidates: **{len(changes)}**\n\n"
            + ("\n".join(f"  - `{c['candidate_id']}`: {c['location_name']} ({c['verification_status']}, NDVI drop {c['ndvi_drop_score']})" for c in changes) if changes else "No change candidates recorded.")
        )
        conn.close()
        return {
            "query": q,
            "location": req.state_id or "National",
            "observation_time": scenes[0]["acq_timestamp"] if scenes else None,
            "answer": answer,
            "evidence": evidence,
            "sources_cited": sources_cited,
            "prediction_status": "SATELLITE_OBSERVATION_SUMMARY",
            "uncertainty": "Optical scenes with >35% cloud cover are filtered; SAR backscatter changes require human verification.",
            "missing_information": missing_info,
        }

    # 3. District / State Lookup (e.g., "Wayanad", "Sikkim", "Chamoli", etc.)
    matched_district = None
    if req.district_id:
        matched_district = conn.execute("SELECT * FROM districts WHERE LOWER(district_id) = ?;", (req.district_id.lower(),)).fetchone()
    if not matched_district:
        all_dists = conn.execute("SELECT * FROM districts;").fetchall()
        for d in all_dists:
            d_short = d["name"].split("(")[0].strip().lower()
            if d_short and d_short in ql:
                matched_district = d
                break

    if matched_district:
        d = dict(matched_district)
        st = dict(conn.execute("SELECT * FROM states WHERE state_id = ?;", (d["state_id"],)).fetchone())
        weather = conn.execute(
            "SELECT * FROM weather_observations WHERE district_id = ? ORDER BY observation_timestamp DESC LIMIT 1;",
            (d["district_id"],),
        ).fetchone()
        rain = conn.execute(
            "SELECT * FROM rainfall_observations WHERE district_id = ? ORDER BY observation_timestamp DESC LIMIT 1;",
            (d["district_id"],),
        ).fetchone()
        ls_cnt = conn.execute(
            "SELECT COUNT(*) FROM landslide_events WHERE LOWER(state) = ?;", (st["name"].lower(),)
        ).fetchone()[0]
        alerts = [
            dict(a)
            for a in conn.execute(
                "SELECT alert_id, location_name, severity, workflow_status FROM alerts WHERE workflow_status != 'RESOLVED' AND LOWER(location_name) LIKE ?;",
                (f"%{d['name'].split('(')[0].strip().lower()}%",),
            ).fetchall()
        ]
        conn.close()

        sources_cited.extend(["Database: states", "Database: districts", "Database: landslide_events", "Database: alerts"])
        if weather:
            sources_cited.append(f"Weather: {weather['source_id']}")
        else:
            missing_info.append("No live weather observation ingested for this district yet.")
        if not rain:
            missing_info.append("No live rainfall accumulation record ingested for this district yet.")
        if st["coverage_status"] != "VALIDATED_PREDICTION_AVAILABLE":
            missing_info.append(f"Regional ML model calibration status: {st['model_status']}.")

        evidence = {
            "district": d,
            "state": st["name"],
            "coverage_status": st["coverage_status"],
            "model_status": st["model_status"],
            "state_historical_landslides": ls_cnt,
            "latest_weather": dict(weather) if weather else None,
            "latest_rainfall": dict(rain) if rain else None,
            "active_alerts": alerts,
        }
        w_line = f"• **Live Weather:** {weather['temperature_c']}°C, Humidity {weather['humidity_pct']}% (Obs: {weather['observation_timestamp']}, Source: {weather['source_id']})" if weather else "• **Live Weather:** UNAVAILABLE (not yet synced for this district)"
        r_line = f"• **Observed Rainfall:** 24h `{rain['rain_24h_mm']} mm`, 72h `{rain['rain_72h_mm']} mm`" if rain else "• **Observed Rainfall:** UNAVAILABLE"

        answer = (
            f"**District Intelligence: {d['name']}, {st['name']}**\n\n"
            f"• **Coverage & Model Status:** `{st['coverage_status']}` (`{st['model_status']}`)\n"
            f"• **State Historical Landslides Recorded:** {ls_cnt}\n"
            f"{w_line}\n"
            f"{r_line}\n"
            f"• **Active Alerts Matching District:** {len(alerts)}"
        )
        return {
            "query": q,
            "location": f"{d['name']}, {st['name']}",
            "observation_time": weather["observation_timestamp"] if weather else None,
            "answer": answer,
            "evidence": evidence,
            "sources_cited": sources_cited,
            "prediction_status": st["model_status"],
            "uncertainty": "High uncertainty where regional ML calibration is pending or live rainfall is absent.",
            "missing_information": missing_info,
        }

    # 4. General Elevated Risk / Roads / National Summary
    high_slopes = [
        dict(r)
        for r in conn.execute(
            "SELECT slope_id, name, district, state, hazard_level, risk_score, nearest_road FROM monitored_slopes WHERE risk_score >= 0.65 ORDER BY risk_score DESC LIMIT 10;"
        ).fetchall()
    ]
    issued_alerts = [
        dict(r)
        for r in conn.execute(
            "SELECT alert_id, location_name, severity, workflow_status FROM alerts WHERE workflow_status = 'ISSUED';"
        ).fetchall()
    ]
    conn.close()
    sources_cited.extend(["Database: monitored_slopes", "Database: alerts"])
    evidence = {"elevated_slopes": high_slopes, "official_issued_warnings": issued_alerts}

    answer = (
        f"**National Elevated Risk & Corridor Summary:**\n\n"
        f"• **Monitored Slopes with Risk ≥ 0.65:** {len(high_slopes)}\n"
        + "\n".join(f"  - `{s['slope_id']}` **{s['name']}** ({s['district']}, {s['state']}): `{s['hazard_level']}` (Score: {s['risk_score']}, Road: {s['nearest_road']})" for s in high_slopes[:5])
        + f"\n\n• **Official Issued Warnings:** {len(issued_alerts)}"
    )
    return {
        "query": q,
        "location": "National",
        "observation_time": now,
        "answer": answer,
        "evidence": evidence,
        "sources_cited": sources_cited,
        "prediction_status": "MIXED_NATIONAL_COVERAGE",
        "uncertainty": "Only Sikkim monitored slopes have calibrated RF v2.0 probabilities; other regions await calibration.",
        "missing_information": ["Specify a state or district name (e.g., Wayanad, Chamoli, Gangtok) for localized evidence."],
    }
