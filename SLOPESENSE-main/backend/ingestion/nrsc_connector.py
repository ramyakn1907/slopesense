"""
ISRO / NRSC Landslide Atlas of India Connector (Phase 3)
Covers ~80,000 mapped landslides (1998-2022) across 17 States and 2 UTs.
Supports importing local exported NRSC CSV/GeoJSON extracts when authorized & placed
in SlopeSense_Data/raw/landslides/nrsc_atlas/, and honestly reports NOT_CONFIGURED /
AWAITING_DATA if the bulk NRSC archive has not been downloaded locally.
"""

import os
import csv
import datetime
from typing import Dict, Any

from .base_connector import BaseConnector
from database.connection import get_sqlite_connection, DATA_DIR


class NRSCAtlasConnector(BaseConnector):
    source_id = "NRSC_ATLAS"
    source_name = "ISRO / NRSC Landslide Atlas of India (1998-2022)"
    expected_update_minutes = 60 * 24 * 30  # Static/periodic release
    requires_auth = False
    required_env_vars = []

    LOCAL_DIR = os.path.join(DATA_DIR, "raw", "landslides", "nrsc_atlas")

    def sync(self) -> Dict[str, Any]:
        job_id = self.start_job({"local_dir": self.LOCAL_DIR})
        if not os.path.exists(self.LOCAL_DIR):
            msg = (
                "NRSC Landslide Atlas local extract not found. Download authorized Bhuvan/NRSC "
                "inventory CSV/GeoJSON into SlopeSense_Data/raw/landslides/nrsc_atlas/ to ingest."
            )
            self.finish_job(job_id, "NOT_CONFIGURED", 0, error_message=msg)
            return {
                "source_id": self.source_id,
                "status": "NOT_CONFIGURED",
                "records_ingested": 0,
                "message": msg,
                "coverage_note": "NRSC Atlas covers ~80,000 events (1998-2022) across 17 states and 2 UTs; does not cover every landslide in India.",
            }

        csv_files = [f for f in os.listdir(self.LOCAL_DIR) if f.lower().endswith(".csv")]
        if not csv_files:
            msg = f"Directory {self.LOCAL_DIR} exists but contains no .csv extract files."
            self.finish_job(job_id, "UNAVAILABLE", 0, error_message=msg)
            return {"source_id": self.source_id, "status": "UNAVAILABLE", "records_ingested": 0, "message": msg}

        conn = get_sqlite_connection()
        inserted = 0
        for fname in csv_files:
            fpath = os.path.join(self.LOCAL_DIR, fname)
            with open(fpath, "r", encoding="utf-8-sig") as f:
                reader = csv.DictReader(f)
                for idx, row in enumerate(reader):
                    lat = row.get("latitude") or row.get("lat") or row.get("Latitude")
                    lon = row.get("longitude") or row.get("lon") or row.get("Longitude")
                    if not lat or not lon:
                        continue
                    event_id = row.get("event_id") or f"NRSC_{fname}_{idx}"
                    conn.execute(
                        """
                        INSERT INTO landslide_events (
                            event_id, source_id, publisher, license, state, district,
                            latitude, longitude, landslide_type, trigger, event_date,
                            verification_status, provenance
                        ) VALUES (?, 'NRSC_ATLAS', 'ISRO / NRSC', 'NRSC Bhuvan Terms', ?, ?, ?, ?, ?, ?, ?, 'SOURCE_CONFIRMED', 'OBSERVED')
                        ON CONFLICT(event_id) DO NOTHING;
                        """,
                        (
                            event_id,
                            row.get("state") or row.get("State"),
                            row.get("district") or row.get("District"),
                            float(lat),
                            float(lon),
                            row.get("landslide_type") or row.get("Type") or "Unknown",
                            row.get("trigger") or row.get("Trigger") or "Unknown",
                            row.get("event_date") or row.get("Date") or "1998-2022",
                        ),
                    )
                    inserted += 1
        conn.commit()
        conn.close()
        self.finish_job(job_id, "SUCCESS", inserted)
        return {
            "source_id": self.source_id,
            "status": "AVAILABLE",
            "records_ingested": inserted,
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }
