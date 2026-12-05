"""
IMD (India Meteorological Department) & Live Weather Connectors (Phase 4)
1. IMDConnector: Uses official IMD API endpoints when IMD_API_KEY & IMD_BASE_URL
   are configured via environment variables. Never invents IMD endpoints or responses.
2. OpenMeteoLiveConnector: Genuine live weather, rolling rainfall (1h/3h/6h/12h/24h/48h/72h),
   and 24h/48h/72h forecast connector using Open-Meteo's public API, clearly tagged as
   source_id='OPEN_METEO_LIVE' (never impersonating IMD).
"""

import os
import uuid
import datetime
from typing import Dict, Any, List, Optional

from .base_connector import BaseConnector
from database.connection import get_sqlite_connection


class IMDConnector(BaseConnector):
    source_id = "IMD_WEATHER"
    source_name = "India Meteorological Department (IMD)"
    expected_update_minutes = 60
    requires_auth = True
    required_env_vars = ["IMD_API_KEY", "IMD_BASE_URL"]

    def fetch_district_observations(self, state_id: Optional[str] = None) -> Dict[str, Any]:
        job_id = self.start_job({"state_id": state_id})
        if not self.is_configured():
            msg = (
                "IMD API credentials not configured. Set IMD_API_KEY and IMD_BASE_URL "
                "(official IMD Mausam/AWS API) in environment."
            )
            self.finish_job(job_id, "NOT_CONFIGURED", 0, error_message=msg)
            return {
                "source_id": self.source_id,
                "status": "NOT_CONFIGURED",
                "missing_credentials": self.missing_credentials(),
                "message": msg,
            }

        base_url = os.getenv("IMD_BASE_URL", "").rstrip("/")
        api_key = os.getenv("IMD_API_KEY", "")
        try:
            payload = self.http_get_json(
                f"{base_url}/api/current_wx_api.php",
                headers={"Authorization": f"Bearer {api_key}"},
            )
            now = datetime.datetime.now(datetime.timezone.utc).isoformat()
            records = payload if isinstance(payload, list) else payload.get("data", [])
            conn = get_sqlite_connection()
            count = 0
            for item in records:
                obs_id = f"IMD_{uuid.uuid4().hex[:10]}"
                conn.execute(
                    """
                    INSERT INTO weather_observations (
                        obs_id, source_id, station_id, station_name,
                        temperature_c, humidity_pct, wind_speed_kmh,
                        observation_timestamp, retrieved_at, data_status
                    ) VALUES (?, 'IMD_WEATHER', ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE');
                    """,
                    (
                        obs_id,
                        str(item.get("station_id", "")),
                        str(item.get("station_name", "IMD Station")),
                        item.get("temp"),
                        item.get("rh"),
                        item.get("wind_speed"),
                        item.get("obs_time") or now,
                        now,
                    ),
                )
                count += 1
            conn.commit()
            conn.close()
            self.finish_job(job_id, "SUCCESS", count)
            return {"source_id": self.source_id, "status": "AVAILABLE", "records_ingested": count}
        except Exception as e:
            self.finish_job(job_id, "ERROR", 0, error_message=str(e))
            return {"source_id": self.source_id, "status": "ERROR", "error": str(e)}


class OpenMeteoLiveConnector(BaseConnector):
    source_id = "OPEN_METEO_LIVE"
    source_name = "Open-Meteo Live Weather & Forecast API"
    expected_update_minutes = 60
    requires_auth = False
    required_env_vars = []

    def sync_location(
        self,
        lat: float,
        lon: float,
        state_id: str,
        district_id: str,
        location_name: str,
    ) -> Dict[str, Any]:
        job_id = self.start_job({"state_id": state_id, "district_id": district_id})
        url = (
            f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
            "&current=temperature_2m,relative_humidity_2m,precipitation,rain,wind_speed_10m,surface_pressure,weather_code"
            "&hourly=precipitation&past_days=3&forecast_days=3&timezone=UTC"
        )
        try:
            data = self.http_get_json(url, timeout=10)
            now = datetime.datetime.now(datetime.timezone.utc).isoformat()
            current = data.get("current", {})
            obs_time = current.get("time") or now
            if len(obs_time) == 16:
                obs_time = obs_time + ":00Z"

            hourly = data.get("hourly", {})
            times = hourly.get("time", [])
            precips = hourly.get("precipitation", [])

            # Separate past/current hours from future forecast hours
            now_dt = datetime.datetime.now(datetime.timezone.utc)
            past_vals: List[float] = []
            fut_24, fut_48, fut_72 = 0.0, 0.0, 0.0

            for t_str, p_val in zip(times, precips):
                val = float(p_val or 0.0)
                try:
                    t_dt = datetime.datetime.fromisoformat(t_str.replace("Z", "")).replace(tzinfo=datetime.timezone.utc)
                except Exception:
                    continue
                diff_h = (t_dt - now_dt).total_seconds() / 3600.0
                if diff_h <= 0:
                    past_vals.append(val)
                elif diff_h <= 24:
                    fut_24 += val
                elif diff_h <= 48:
                    fut_48 += val
                elif diff_h <= 72:
                    fut_72 += val

            r1h = round(sum(past_vals[-1:]), 2) if past_vals else float(current.get("precipitation") or 0.0)
            r3h = round(sum(past_vals[-3:]), 2) if past_vals else r1h
            r6h = round(sum(past_vals[-6:]), 2) if past_vals else r3h
            r12h = round(sum(past_vals[-12:]), 2) if past_vals else r6h
            r24h = round(sum(past_vals[-24:]), 2) if past_vals else r12h
            r48h = round(sum(past_vals[-48:]), 2) if past_vals else r24h
            r72h = round(sum(past_vals[-72:]), 2) if past_vals else r48h

            conn = get_sqlite_connection()
            obs_id = f"OMW_{district_id}_{uuid.uuid4().hex[:6]}"
            conn.execute(
                """
                INSERT INTO weather_observations (
                    obs_id, source_id, state_id, district_id, station_id, station_name,
                    latitude, longitude, temperature_c, humidity_pct, wind_speed_kmh,
                    pressure_hpa, weather_condition, observation_timestamp, retrieved_at, data_status
                ) VALUES (?, 'OPEN_METEO_LIVE', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE');
                """,
                (
                    obs_id, state_id, district_id, f"OM_{district_id}", location_name,
                    lat, lon,
                    current.get("temperature_2m"),
                    current.get("relative_humidity_2m"),
                    current.get("wind_speed_10m"),
                    current.get("surface_pressure"),
                    f"WMO_{current.get('weather_code', 0)}",
                    obs_time, now,
                ),
            )

            rain_id = f"OMR_{district_id}_{uuid.uuid4().hex[:6]}"
            conn.execute(
                """
                INSERT INTO rainfall_observations (
                    rain_id, source_id, state_id, district_id, station_id, latitude, longitude,
                    rain_1h_mm, rain_3h_mm, rain_6h_mm, rain_12h_mm, rain_24h_mm, rain_48h_mm, rain_72h_mm,
                    api_7d_mm, unit, observation_timestamp, retrieved_at, data_status
                ) VALUES (?, 'OPEN_METEO_LIVE', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'mm', ?, ?, 'AVAILABLE');
                """,
                (
                    rain_id, state_id, district_id, f"OM_{district_id}", lat, lon,
                    r1h, r3h, r6h, r12h, r24h, r48h, r72h, obs_time, now,
                ),
            )

            for horizon, f_mm in [(24, round(fut_24, 2)), (48, round(fut_24 + fut_48, 2)), (72, round(fut_24 + fut_48 + fut_72, 2))]:
                valid_for = (now_dt + datetime.timedelta(hours=horizon)).isoformat()
                fid = f"OMF_{district_id}_{horizon}h_{uuid.uuid4().hex[:6]}"
                conn.execute(
                    """
                    INSERT INTO weather_forecasts (
                        forecast_id, source_id, state_id, district_id, latitude, longitude,
                        horizon_hours, forecast_rain_mm, issued_at, valid_for, retrieved_at, data_status
                    ) VALUES (?, 'OPEN_METEO_LIVE', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE');
                    """,
                    (fid, state_id, district_id, lat, lon, horizon, f_mm, now, valid_for, now),
                )

            conn.commit()
            conn.close()
            self.finish_job(job_id, "SUCCESS", 3, {"district_id": district_id})
            return {
                "source_id": self.source_id,
                "status": "AVAILABLE",
                "district_id": district_id,
                "observation_timestamp": obs_time,
                "retrieved_at": now,
                "rainfall_mm": {"1h": r1h, "3h": r3h, "6h": r6h, "12h": r12h, "24h": r24h, "48h": r48h, "72h": r72h},
                "forecast_mm": {"24h": round(fut_24, 2), "48h": round(fut_24 + fut_48, 2), "72h": round(fut_24 + fut_48 + fut_72, 2)},
            }
        except Exception as e:
            self.finish_job(job_id, "ERROR", 0, error_message=str(e))
            return {"source_id": self.source_id, "status": "ERROR", "error": str(e)}
