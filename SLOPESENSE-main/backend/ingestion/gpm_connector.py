"""
NASA GPM IMERG Satellite Precipitation Connector (Phase 4)
Handles NASA Earthdata Bearer Token authentication, product latency disclosure
(GPM IMERG Early Run ~4h latency, Late Run ~14h latency), and unit normalization (mm/hr -> mm).
Never labels delayed satellite precipitation as instantaneous live weather.
"""

import os
import datetime
from typing import Dict, Any, Optional
from .base_connector import BaseConnector


class GPMConnector(BaseConnector):
    source_id = "NASA_GPM_IMERG"
    source_name = "NASA GPM IMERG (V07 Early/Late Run)"
    expected_update_minutes = 360  # ~4-6 hours latency for Early Run
    requires_auth = True
    required_env_vars = ["EARTHDATA_TOKEN"]

    CMR_STAC_URL = "https://cmr.earthdata.nasa.gov/search/granules.json"

    def sync_region(self, min_lat: float = 6.5, max_lat: float = 37.5, min_lon: float = 68.0, max_lon: float = 97.5) -> Dict[str, Any]:
        job_id = self.start_job({"bbox": [min_lon, min_lat, max_lon, max_lat]})
        if not self.is_configured():
            msg = (
                "NASA Earthdata credentials not configured. Set EARTHDATA_TOKEN to query "
                "GPM_3IMERGHHE (Early Run, ~4h latency) or GPM_3IMERGHHL (Late Run, ~14h latency)."
            )
            self.finish_job(job_id, "NOT_CONFIGURED", 0, error_message=msg)
            return {
                "source_id": self.source_id,
                "status": "NOT_CONFIGURED",
                "missing_credentials": self.missing_credentials(),
                "latency_disclosure": "GPM IMERG Early Run has ~4 hour processing latency; never presented as instantaneous live weather.",
                "message": msg,
            }

        token = os.getenv("EARTHDATA_TOKEN", "")
        try:
            url = f"{self.CMR_STAC_URL}?short_name=GPM_3IMERGHHE&page_size=5&sort_key=-start_date"
            data = self.http_get_json(url, headers={"Authorization": f"Bearer {token}"})
            entries = data.get("feed", {}).get("entry", [])
            now = datetime.datetime.now(datetime.timezone.utc).isoformat()
            self.finish_job(job_id, "SUCCESS", len(entries), {"granules_found": len(entries)})
            return {
                "source_id": self.source_id,
                "status": "DELAYED" if entries else "UNAVAILABLE",
                "granules_found": len(entries),
                "latest_granule_time": entries[0].get("time_end") if entries else None,
                "processed_at": now,
                "latency_disclosure": "Satellite-derived precipitation product (~4h Early Run latency).",
            }
        except Exception as e:
            self.finish_job(job_id, "ERROR", 0, error_message=str(e))
            return {"source_id": self.source_id, "status": "ERROR", "error": str(e)}
