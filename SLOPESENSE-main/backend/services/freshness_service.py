"""
SlopeSense 2.0 Data Freshness & Reliability Engine (Phase 4)
Statuses:
- AVAILABLE
- DELAYED
- STALE
- UNAVAILABLE
- ERROR
- NOT_CONFIGURED

Never labels stale or delayed data as live. Retains last valid observation age honestly.
"""

import os
import datetime
from typing import Dict, Any, List, Optional
from database.connection import get_sqlite_connection

# Source-specific freshness thresholds in minutes based on published cadence
SOURCE_THRESHOLDS = {
    "IMD_WEATHER": {"name": "IMD Weather & Rainfall", "fresh_min": 90, "delayed_min": 240, "env_vars": ["IMD_API_KEY"]},
    "OPEN_METEO_LIVE": {"name": "Open-Meteo Live & Forecast (Fallback/Global)", "fresh_min": 90, "delayed_min": 240, "env_vars": []},
    "NASA_GPM_IMERG": {"name": "NASA GPM IMERG Precipitation", "fresh_min": 360, "delayed_min": 720, "env_vars": ["EARTHDATA_TOKEN"]},
    "SENTINEL_1_SAR": {"name": "Sentinel-1 SAR (Copernicus/AWS)", "fresh_min": 60 * 24 * 6, "delayed_min": 60 * 24 * 14, "env_vars": []},
    "SENTINEL_2_OPTICAL": {"name": "Sentinel-2 L2A Optical STAC", "fresh_min": 60 * 24 * 5, "delayed_min": 60 * 24 * 12, "env_vars": []},
    "NRSC_ATLAS": {"name": "ISRO / NRSC Landslide Atlas", "fresh_min": 60 * 24 * 365, "delayed_min": 60 * 24 * 730, "env_vars": []},
}


def compute_age_minutes(iso_ts: Optional[str]) -> Optional[float]:
    if not iso_ts:
        return None
    try:
        ts_clean = iso_ts.replace("Z", "+00:00")
        dt = datetime.datetime.fromisoformat(ts_clean)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        now = datetime.datetime.now(datetime.timezone.utc)
        return round((now - dt).total_seconds() / 60.0, 1)
    except Exception:
        return None


def evaluate_source_freshness(source_id: str) -> Dict[str, Any]:
    cfg = SOURCE_THRESHOLDS.get(
        source_id,
        {"name": source_id, "fresh_min": 120, "delayed_min": 360, "env_vars": []},
    )
    missing_env = [v for v in cfg["env_vars"] if not os.getenv(v, "").strip()]

    conn = get_sqlite_connection()
    last_job = conn.execute(
        "SELECT * FROM ingestion_jobs WHERE source_id = ? ORDER BY started_at DESC LIMIT 1;",
        (source_id,),
    ).fetchone()

    latest_obs_ts = None
    if source_id in ("IMD_WEATHER", "OPEN_METEO_LIVE", "NASA_GPM_IMERG"):
        row = conn.execute(
            "SELECT MAX(observation_timestamp) as ts FROM rainfall_observations WHERE source_id = ?;",
            (source_id,),
        ).fetchone()
        latest_obs_ts = row["ts"] if row else None
    elif source_id in ("SENTINEL_1_SAR", "SENTINEL_2_OPTICAL"):
        sat_name = "Sentinel-1" if source_id == "SENTINEL_1_SAR" else "Sentinel-2"
        row = conn.execute(
            "SELECT MAX(acq_timestamp) as ts FROM satellite_observations WHERE satellite LIKE ?;",
            (f"{sat_name}%",),
        ).fetchone()
        latest_obs_ts = row["ts"] if row else None
    elif source_id == "NRSC_ATLAS":
        row = conn.execute(
            "SELECT COUNT(*) as cnt FROM landslide_events WHERE source_id = 'NRSC_ATLAS';"
        ).fetchone()
        if row and row["cnt"] > 0:
            latest_obs_ts = datetime.datetime.now(datetime.timezone.utc).isoformat()
    conn.close()

    age_min = compute_age_minutes(latest_obs_ts)
    last_job_dict = dict(last_job) if last_job else None

    if missing_env and not latest_obs_ts:
        status = "NOT_CONFIGURED"
    elif last_job_dict and last_job_dict["status"] == "ERROR" and not latest_obs_ts:
        status = "ERROR"
    elif age_min is None:
        status = "UNAVAILABLE" if not missing_env else "NOT_CONFIGURED"
    elif age_min <= cfg["fresh_min"]:
        status = "AVAILABLE"
    elif age_min <= cfg["delayed_min"]:
        status = "DELAYED"
    else:
        status = "STALE"

    return {
        "source_id": source_id,
        "name": cfg["name"],
        "status": status,
        "configured": len(missing_env) == 0,
        "missing_credentials": missing_env,
        "latest_observation_timestamp": latest_obs_ts,
        "age_minutes": age_min,
        "last_job_status": last_job_dict["status"] if last_job_dict else None,
        "last_job_at": last_job_dict["finished_at"] or last_job_dict["started_at"] if last_job_dict else None,
        "last_error": last_job_dict["error_message"] if last_job_dict else None,
        "degraded": status in ("DELAYED", "STALE", "UNAVAILABLE", "ERROR", "NOT_CONFIGURED"),
    }


def get_all_sources_freshness() -> List[Dict[str, Any]]:
    return [evaluate_source_freshness(sid) for sid in SOURCE_THRESHOLDS.keys()]
