"""
Sentinel-1 SAR Connector (Phase 6)
Queries Copernicus Data Space / AWS Earth Search STAC for Sentinel-1 GRD/SLC scenes.
Tracks acquisition metadata, processing status, coherence/backscatter availability,
and requires human verification before interpreting backscatter change as a landslide.
"""

import os
import json
import uuid
import datetime
import urllib.request
from typing import Dict, Any, Optional, List

from .base_connector import BaseConnector
from database.connection import get_sqlite_connection


class Sentinel1Connector(BaseConnector):
    source_id = "SENTINEL_1_SAR"
    source_name = "Copernicus Sentinel-1 SAR (GRD / InSAR)"
    expected_update_minutes = 60 * 24 * 6
    requires_auth = False  # Public STAC catalog search; SLC InSAR downloads require CDSE token
    required_env_vars = []

    STAC_SEARCH_URL = "https://earth-search.aws.element84.com/v1/search"

    def search_scenes(
        self,
        min_lat: float,
        max_lat: float,
        min_lon: float,
        max_lon: float,
        state_id: Optional[str] = None,
        district_id: Optional[str] = None,
        limit: int = 10,
    ) -> Dict[str, Any]:
        job_id = self.start_job({"state_id": state_id, "district_id": district_id})
        body = {
            "collections": ["sentinel-1-grd"],
            "bbox": [min_lon, min_lat, max_lon, max_lat],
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
                assets = feat.get("assets", {})
                preview = assets.get("thumbnail", {}).get("href") or assets.get("rendered_preview", {}).get("href")
                asset_url = assets.get("vv", {}).get("href") or assets.get("vh", {}).get("href")

                obs_id = f"S1_{uuid.uuid4().hex[:10].upper()}"
                conn.execute(
                    """
                    INSERT INTO satellite_observations (
                        obs_id, satellite, sensor, product_id, state_id, district_id,
                        acq_timestamp, processing_timestamp, min_lat, max_lat, min_lon, max_lon,
                        cloud_cover_pct, processing_method, processing_status, quality_status,
                        asset_url, preview_url, provenance
                    ) VALUES (?, 'Sentinel-1', 'C-SAR', ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'STAC_METADATA_CATALOGUED', 'CATALOGUED', 'UNVERIFIED_BACKSCATTER', ?, ?, 'OBSERVED_SCENE')
                    ON CONFLICT(product_id) DO NOTHING;
                    """,
                    (
                        obs_id, pid, state_id, district_id, acq_ts, now,
                        bbox[1], bbox[3], bbox[0], bbox[2],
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
                "insar_note": "Backscatter/InSAR deformation requires multi-temporal SLC interferometric processing and human verification.",
            }
        except Exception as e:
            self.finish_job(job_id, "ERROR", 0, error_message=str(e))
            return {"source_id": self.source_id, "status": "ERROR", "error": str(e)}
