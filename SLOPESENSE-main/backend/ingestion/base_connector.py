"""
SlopeSense 2.0 Base Data Connector
Provides uniform:
- Configuration & credential checking (never stores secrets in code)
- HTTP retry & rate-limit backoff (using stdlib urllib so zero external C-DLL dependency)
- Ingestion job audit logging in SQLite (ingestion_jobs table)
- Standardized status reporting: AVAILABLE, DELAYED, STALE, UNAVAILABLE, ERROR, NOT_CONFIGURED
"""

import os
import json
import time
import uuid
import urllib.request
import urllib.error
import datetime
import logging
from typing import Dict, Any, Optional

from database.connection import get_sqlite_connection

logger = logging.getLogger("slopesense.ingestion")


class BaseConnector:
    source_id: str = "BASE"
    source_name: str = "Base Data Source"
    expected_update_minutes: int = 60
    requires_auth: bool = False
    required_env_vars: list = []

    def is_configured(self) -> bool:
        if not self.requires_auth:
            return True
        return all(bool(os.getenv(var, "").strip()) for var in self.required_env_vars)

    def missing_credentials(self) -> list:
        return [var for var in self.required_env_vars if not os.getenv(var, "").strip()]

    def http_get_json(
        self,
        url: str,
        headers: Optional[Dict[str, str]] = None,
        timeout: int = 12,
        max_retries: int = 2,
    ) -> Dict[str, Any]:
        req_headers = {"User-Agent": "SlopeSense/2.0 (Disaster-Intelligence-Platform)"}
        if headers:
            req_headers.update(headers)

        last_err: Optional[Exception] = None
        for attempt in range(max_retries + 1):
            try:
                req = urllib.request.Request(url, headers=req_headers, method="GET")
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    raw = resp.read().decode("utf-8")
                    return json.loads(raw)
            except urllib.error.HTTPError as e:
                last_err = e
                if e.code == 429 and attempt < max_retries:
                    time.sleep(1.5 * (attempt + 1))
                    continue
                if 500 <= e.code < 600 and attempt < max_retries:
                    time.sleep(1.0 * (attempt + 1))
                    continue
                raise
            except Exception as e:
                last_err = e
                if attempt < max_retries:
                    time.sleep(1.0)
                    continue
                raise
        raise RuntimeError(f"Failed GET {url}: {last_err}")

    def start_job(self, metadata: Optional[Dict[str, Any]] = None) -> str:
        job_id = f"JOB_{self.source_id}_{uuid.uuid4().hex[:8].upper()}"
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        conn = get_sqlite_connection()
        conn.execute(
            """
            INSERT INTO ingestion_jobs (job_id, source_id, status, records_ingested, started_at, metadata)
            VALUES (?, ?, 'RUNNING', 0, ?, ?);
            """,
            (job_id, self.source_id, now, json.dumps(metadata or {})),
        )
        conn.commit()
        conn.close()
        return job_id

    def finish_job(
        self,
        job_id: str,
        status: str,
        records_ingested: int = 0,
        error_message: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ):
        now = datetime.datetime.now(datetime.timezone.utc).isoformat()
        conn = get_sqlite_connection()
        conn.execute(
            """
            UPDATE ingestion_jobs
            SET status = ?, records_ingested = ?, error_message = ?, finished_at = ?, metadata = ?
            WHERE job_id = ?;
            """,
            (status, records_ingested, error_message, now, json.dumps(metadata or {}), job_id),
        )
        if status == "SUCCESS":
            conn.execute(
                """
                UPDATE data_sources SET last_retrieved_at = ?, status = 'AVAILABLE'
                WHERE source_id = ?;
                """,
                (now, self.source_id),
            )
        conn.commit()
        conn.close()

    def get_health(self) -> Dict[str, Any]:
        configured = self.is_configured()
        conn = get_sqlite_connection()
        last_job = conn.execute(
            """
            SELECT * FROM ingestion_jobs WHERE source_id = ?
            ORDER BY started_at DESC LIMIT 1;
            """,
            (self.source_id,),
        ).fetchone()
        conn.close()

        return {
            "source_id": self.source_id,
            "source_name": self.source_name,
            "configured": configured,
            "missing_credentials": self.missing_credentials(),
            "expected_update_minutes": self.expected_update_minutes,
            "last_job": dict(last_job) if last_job else None,
        }
