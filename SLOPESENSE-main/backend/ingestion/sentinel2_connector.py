"""
Sentinel-2 Optical L2A Connector (Phase 6)
Queries AWS Earth Search STAC for Sentinel-2 L2A scenes with cloud-cover filtering.
"""

import json
import uuid
import datetime
import urllib.request
from typing import Dict, Any, Optional

from .base_connector import BaseConnector
from database.connection import get_sqlite_connection


class Sentinel2Connector(BaseConnector):
    source_id = "SENTINEL_2_OPTICAL"
    source_name = "Copernicus Sentinel-2 L2A Optical STAC"
    expected_update_minutes = 60 * 24 * 5
    requires_auth = False
    required_env_vars = []

    STAC_SEARCH_URL = "https://earth-search.aws.element84.com/v1/search"

    def search_scenes(
        self,
        min_lat: float,
        max_lat: float,
        min_lon: float,
        max_lon: float,
        max_cloud_pct: float = 35.0,
        state_id: Optional[str] = None,
        district_id: Optional[str] = None,
        limit: int = 10,
    ) -> Dict[str, Any]:
        job_id = self.start_job({"state_id": state_id, "max_cloud_pct": max_cloud_pct})
        body = {
            "collections": ["sentinel-2-l2a"],
            "bbox": [min_lon, min_lat, max_lon, max_lat],
            "query": {"eo:cloud_cover": {"lte": max_cloud_pct}},
            "limit": limit,
        }
        try:
            req = urllib.request.Request(
                self.STAC_SEARCH_URL,
                data=json.dumps(body).encode("utf-8"),
                headers={"Content-Type": "application/json", "User-Agent": "SlopeSense/2.0"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                payload = json.loads(resp.read().decode("utf-8"))

            features = payload.get("features", [])
            now = datetime.datetime.now(datetime.timezone.utc).isoformat()
            conn = get_sqlite_connection()
            stored = 0
            for feat in features:
                pid = feat.get("id")
                props = feat.get("properties", {})
                bbox = feat.get("bbox", [min_lon, min_lat, max_lon, max_lat])
                acq_ts = props.get("datetime") or now
                cloud = props.get("eo:cloud_cover")
                assets = feat.get("assets", {})
                preview = assets.get("thumbnail", {}).get("href") or assets.get("visual", {}).get("href")
                asset_url = assets.get("visual", {}).get("href") or assets.get("red", {}).get("href")

                obs_id = f"S2_{uuid.uuid4().hex[:10].upper()}"
                conn.execute(
                    """
                    INSERT INTO satellite_observations (
                        obs_id, satellite, sensor, product_id, state_id, district_id,
                        acq_timestamp, processing_timestamp, min_lat, max_lat, min_lon, max_lon,
                        cloud_cover_pct, processing_method, processing_status, quality_status,
                        asset_url, preview_url, provenance
                    ) VALUES (?, 'Sentinel-2', 'MSI-L2A', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'STAC_OPTICAL_FILTERED', 'CATALOGUED', ?, ?, ?, 'OBSERVED_SCENE')
                    ON CONFLICT(product_id) DO NOTHING;
                    """,
                    (
                        obs_id, pid, state_id, district_id, acq_ts, now,
                        bbox[1], bbox[3], bbox[0], bbox[2],
                        cloud,
                        "CLEAR_SKY" if (cloud is not None and cloud <= 20) else "PARTIAL_CLOUD",
                        asset_url, preview,
                    ),
                )
                stored += 1
            conn.commit()
            conn.close()
            self.finish_job(job_id, "SUCCESS", stored)
            return {
                "source_id": self.source_id,
                "status": "AVAILABLE",
                "scenes_found": len(features),
                "stored": stored,
            }
        except Exception as e:
            self.finish_job(job_id, "ERROR", 0, error_message=str(e))
            return {"source_id": self.source_id, "status": "ERROR", "error": str(e)}
