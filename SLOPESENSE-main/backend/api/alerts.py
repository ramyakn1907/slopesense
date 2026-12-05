"""
SlopeSense 2.0 Alert Management Endpoints (/api/v2/alerts/*)
Enforces JWT RBAC (never trusts client-supplied X-Auth-Role headers).
Preserves lifecycle: DRAFT -> REVIEWED -> ISSUED -> ACKNOWLEDGED -> ESCALATED -> RESOLVED
Separates AI_RISK_CANDIDATE, INTERNAL_OPERATIONAL_ALERT, and OFFICIAL_WARNING.
"""

import uuid
import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from database.connection import get_sqlite_connection
from services.auth_service import require_role

router = APIRouter(prefix="/api/v2/alerts", tags=["Alerts & Early Warning v2"])


class AlertDraftV2(BaseModel):
    slope_id: str
    location_name: str
    severity: str = Field(..., pattern="^(WATCH|WARNING|CRITICAL)$")
    hazard_score: float = Field(..., ge=0.0, le=1.0)
    message: str
    recommended_action: str


class AlertResolveV2(BaseModel):
    resolution_notes: str = Field(..., min_length=5)


def _alert_tier(workflow_status: str) -> str:
    if workflow_status == "ISSUED":
        return "OFFICIAL_WARNING"
    if workflow_status in ("REVIEWED", "ACKNOWLEDGED", "ESCALATED"):
        return "INTERNAL_OPERATIONAL_ALERT"
    return "AI_RISK_CANDIDATE"


def _log_audit(action: str, entity_id: str, details: str):
    conn = get_sqlite_connection()
    conn.execute(
        "INSERT INTO audit_logs (timestamp, user_action, entity_type, entity_id, details) VALUES (?, ?, 'ALERT', ?, ?);",
        (datetime.datetime.now(datetime.timezone.utc).isoformat(), action, entity_id, details),
    )
    conn.commit()
    conn.close()


@router.get("")
def list_v2_alerts(workflow_status: Optional[str] = None, severity: Optional[str] = None):
    conn = get_sqlite_connection()
    q = "SELECT * FROM alerts WHERE 1=1"
    p = []
    if workflow_status:
        q += " AND workflow_status = ?"
        p.append(workflow_status.upper())
    if severity:
        q += " AND severity = ?"
        p.append(severity.upper())
    q += " ORDER BY created_at DESC;"
    rows = [dict(r) for r in conn.execute(q, p).fetchall()]
    conn.close()
    for r in rows:
        r["alert_tier"] = _alert_tier(r.get("workflow_status", "DRAFT"))
    return {"count": len(rows), "alerts": rows}


@router.post("/draft", status_code=status.HTTP_201_CREATED)
def draft_v2_alert(req: AlertDraftV2):
    alert_id = f"ALT_{uuid.uuid4().hex[:8].upper()}"
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    conn = get_sqlite_connection()
    conn.execute(
        """
        INSERT INTO alerts (
            alert_id, slope_id, location_name, severity, hazard_score,
            message, recommended_action, workflow_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?);
        """,
        (alert_id, req.slope_id, req.location_name, req.severity, req.hazard_score, req.message, req.recommended_action, now),
    )
    conn.commit()
    conn.close()
    _log_audit("ALERT_DRAFT_V2", alert_id, f"AI risk candidate drafted for {req.location_name}")
    return {"alert_id": alert_id, "workflow_status": "DRAFT", "alert_tier": "AI_RISK_CANDIDATE"}


@router.post("/{alert_id}/review")
def review_v2_alert(alert_id: str, user: dict = Depends(require_role("duty_engineer", "authorized_officer"))):
    conn = get_sqlite_connection()
    row = conn.execute("SELECT * FROM alerts WHERE alert_id = ?;", (alert_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found.")
    conn.execute("UPDATE alerts SET workflow_status = 'REVIEWED' WHERE alert_id = ?;", (alert_id,))
    conn.commit()
    conn.close()
    _log_audit("ALERT_REVIEWED_V2", alert_id, f"Reviewed by {user['username']} ({user['role']})")
    return {"alert_id": alert_id, "workflow_status": "REVIEWED", "alert_tier": "INTERNAL_OPERATIONAL_ALERT", "reviewed_by": user["username"]}


@router.post("/{alert_id}/issue")
def issue_v2_alert(alert_id: str, user: dict = Depends(require_role("authorized_officer"))):
    conn = get_sqlite_connection()
    row = conn.execute("SELECT * FROM alerts WHERE alert_id = ?;", (alert_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found.")
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    conn.execute("UPDATE alerts SET workflow_status = 'ISSUED', issued_at = ? WHERE alert_id = ?;", (now, alert_id))
    conn.commit()
    conn.close()
    _log_audit("ALERT_ISSUED_V2", alert_id, f"Official warning issued by {user['username']} ({user['role']})")
    return {"alert_id": alert_id, "workflow_status": "ISSUED", "alert_tier": "OFFICIAL_WARNING", "issued_by": user["username"], "issued_at": now}


@router.post("/{alert_id}/acknowledge")
def acknowledge_v2_alert(alert_id: str, user: dict = Depends(require_role("duty_engineer", "authorized_officer"))):
    conn = get_sqlite_connection()
    row = conn.execute("SELECT * FROM alerts WHERE alert_id = ?;", (alert_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found.")
    conn.execute(
        "UPDATE alerts SET workflow_status = 'ACKNOWLEDGED', acknowledged_by = ? WHERE alert_id = ?;",
        (user["full_name"], alert_id),
    )
    conn.commit()
    conn.close()
    _log_audit("ALERT_ACKNOWLEDGED_V2", alert_id, f"Acknowledged by {user['username']}")
    return {"alert_id": alert_id, "workflow_status": "ACKNOWLEDGED", "acknowledged_by": user["full_name"]}


@router.post("/{alert_id}/escalate")
def escalate_v2_alert(alert_id: str, user: dict = Depends(require_role("authorized_officer"))):
    conn = get_sqlite_connection()
    row = conn.execute("SELECT * FROM alerts WHERE alert_id = ?;", (alert_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found.")
    conn.execute("UPDATE alerts SET workflow_status = 'ESCALATED', severity = 'CRITICAL' WHERE alert_id = ?;", (alert_id,))
    conn.commit()
    conn.close()
    _log_audit("ALERT_ESCALATED_V2", alert_id, f"Escalated to CRITICAL by {user['username']}")
    return {"alert_id": alert_id, "workflow_status": "ESCALATED", "severity": "CRITICAL"}


@router.post("/{alert_id}/resolve")
def resolve_v2_alert(alert_id: str, req: AlertResolveV2, user: dict = Depends(require_role("authorized_officer"))):
    conn = get_sqlite_connection()
    row = conn.execute("SELECT * FROM alerts WHERE alert_id = ?;", (alert_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail=f"Alert '{alert_id}' not found.")
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    conn.execute("UPDATE alerts SET workflow_status = 'RESOLVED', resolved_at = ? WHERE alert_id = ?;", (now, alert_id))
    conn.commit()
    conn.close()
    _log_audit("ALERT_RESOLVED_V2", alert_id, f"Resolved by {user['username']}: {req.resolution_notes}")
    return {"alert_id": alert_id, "workflow_status": "RESOLVED", "resolved_at": now}
