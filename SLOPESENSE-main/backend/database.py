"""
SlopeSense Persistence & Database Layer (SQLite + Spatial/JSON)
Stores and indexes:
- Data Source Registry & Lifecycle Status
- Monitored Slopes & Pilot Coordinates
- Real Historical Landslide Inventory
- OpenStreetMap Critical Facilities & Settlements
- Satellite Scene Matches & Change Candidates
- Risk Assessments & Scenario Runs
- Alerts & Early-Warning Lifecycle
- Citizen Reports & Field Verifications
- Emergency Inspection Prioritization
- Traceable Audit Logs
"""

import os
import sqlite3
import json
import datetime
from typing import List, Dict, Any, Optional

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BACKEND_DIR)
DATA_DIR = os.path.join(PROJECT_ROOT, "SlopeSense_Data")
DB_PATH = os.path.join(DATA_DIR, "processed", "slopesense.db")

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    c = conn.cursor()
    
    # 1. Data Sources Registry
    c.execute("""
    CREATE TABLE IF NOT EXISTS data_sources (
        source_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT,
        publisher TEXT,
        official_source_url TEXT,
        coverage TEXT,
        format TEXT,
        licence TEXT,
        status TEXT NOT NULL,
        download_status TEXT,
        validation_status TEXT,
        file_path TEXT,
        record_count INTEGER,
        last_retrieved_at TEXT,
        limitations TEXT
    );
    """)

    # 2. Monitored Slopes / Zones
    c.execute("""
    CREATE TABLE IF NOT EXISTS monitored_slopes (
        slope_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        district TEXT NOT NULL,
        state TEXT NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        elevation_m REAL,
        slope_deg REAL,
        aspect_deg REAL,
        tri REAL,
        tpi REAL,
        dist_to_road_m REAL,
        nearest_road TEXT,
        settlement_near TEXT,
        hazard_level TEXT DEFAULT 'LOW',
        susceptibility_score REAL,
        current_hazard_score REAL,
        risk_score REAL,
        last_updated TEXT
    );
    """)

    # 3. Landslide Events (Real inventory)
    c.execute("""
    CREATE TABLE IF NOT EXISTS landslide_events (
        event_id TEXT PRIMARY KEY,
        source_id TEXT,
        publisher TEXT,
        license TEXT,
        state TEXT,
        district TEXT,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        landslide_type TEXT,
        trigger TEXT,
        event_date TEXT,
        verification_status TEXT NOT NULL,
        provenance TEXT NOT NULL
    );
    """)

    # 4. Critical Infrastructure (Hospitals, Police, Fire, Clinics)
    c.execute("""
    CREATE TABLE IF NOT EXISTS critical_infrastructure (
        osm_id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        kind TEXT NOT NULL,
        operator TEXT,
        emergency TEXT,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL
    );
    """)

    # 5. Settlements (Towns, Villages, Hamlets)
    c.execute("""
    CREATE TABLE IF NOT EXISTS settlements (
        osm_id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        place_type TEXT,
        population INTEGER,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL
    );
    """)

    # 6. Satellite Scenes & Matches
    c.execute("""
    CREATE TABLE IF NOT EXISTS satellite_matches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id TEXT,
        satellite TEXT,
        sensor TEXT,
        product_id TEXT,
        role TEXT,
        acq_date TEXT,
        delta_days INTEGER,
        cloud_cover_pct REAL,
        asset_url TEXT,
        usability TEXT,
        provenance TEXT
    );
    """)

    # 7. Landscape Change Detection Candidates
    c.execute("""
    CREATE TABLE IF NOT EXISTS change_candidates (
        candidate_id TEXT PRIMARY KEY,
        location_name TEXT,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        pre_scene TEXT,
        post_scene TEXT,
        method TEXT,
        ndvi_drop REAL,
        area_sqm REAL,
        detection_confidence REAL,
        status TEXT NOT NULL DEFAULT 'CANDIDATE',
        created_at TEXT
    );
    """)

    # 8. Alerts & Early Warnings
    c.execute("""
    CREATE TABLE IF NOT EXISTS alerts (
        alert_id TEXT PRIMARY KEY,
        slope_id TEXT,
        location_name TEXT,
        severity TEXT NOT NULL,
        trigger_factor TEXT,
        rainfall_72h_mm REAL,
        slope_deg REAL,
        score REAL,
        message TEXT,
        recommended_action TEXT,
        verification_status TEXT DEFAULT 'SOURCE_CONFIRMED',
        ack_status TEXT DEFAULT 'UNACKNOWLEDGED',
        acknowledged_by TEXT,
        created_at TEXT
    );
    """)

    # 9. Citizen Field Reports
    c.execute("""
    CREATE TABLE IF NOT EXISTS citizen_reports (
        report_id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        location_name TEXT,
        observation_time TEXT NOT NULL,
        photo_filename TEXT,
        reporter_name TEXT,
        reporter_contact TEXT,
        status TEXT NOT NULL DEFAULT 'SUBMITTED',
        reviewer_notes TEXT,
        verified_by TEXT,
        verified_at TEXT,
        created_at TEXT
    );
    """)

    # 10. Emergency Inspection Assignments
    c.execute("""
    CREATE TABLE IF NOT EXISTS inspection_assignments (
        inspection_id TEXT PRIMARY KEY,
        slope_id TEXT,
        location_name TEXT,
        priority_rank INTEGER,
        priority_level TEXT,
        hazard_score REAL,
        nearby_population_estimate INTEGER,
        reasons TEXT,
        assigned_to TEXT,
        status TEXT DEFAULT 'PENDING',
        findings TEXT,
        assigned_at TEXT,
        completed_at TEXT
    );
    """)

    # 11. Audit Logs
    c.execute("""
    CREATE TABLE IF NOT EXISTS audit_logs (
        log_id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp TEXT NOT NULL,
        user_action TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT,
        details TEXT
    );
    """)

    conn.commit()
    migrate_db(conn)
    conn.close()
    print("Database tables initialized successfully.")

def migrate_db(conn=None):
    """Safely and idempotently migrates SQLite schema without altering existing records."""
    close_at_end = False
    if conn is None:
        conn = get_connection()
        close_at_end = True
    c = conn.cursor()

    # Columns to add to alerts
    alert_cols = {
        "workflow_status": "TEXT DEFAULT 'ISSUED'",
        "reviewed_by": "TEXT",
        "reviewed_at": "TEXT",
        "issued_by": "TEXT",
        "issued_at": "TEXT",
        "resolved_by": "TEXT",
        "resolved_at": "TEXT",
        "resolution_notes": "TEXT",
        "evidence_sources": "TEXT",
        "missing_stale_inputs": "TEXT",
        "audit_trail": "TEXT"
    }
    existing_alert_cols = [r[1] for r in c.execute("PRAGMA table_info(alerts)").fetchall()]
    for col, col_def in alert_cols.items():
        if col not in existing_alert_cols:
            c.execute(f"ALTER TABLE alerts ADD COLUMN {col} {col_def};")

    # Columns to add to citizen_reports
    citizen_cols = {
        "photo_url": "TEXT",
        "review_history": "TEXT"
    }
    existing_citizen_cols = [r[1] for r in c.execute("PRAGMA table_info(citizen_reports)").fetchall()]
    for col, col_def in citizen_cols.items():
        if col not in existing_citizen_cols:
            c.execute(f"ALTER TABLE citizen_reports ADD COLUMN {col} {col_def};")

    # Columns to add to inspection_assignments
    existing_insp_cols = [r[1] for r in c.execute("PRAGMA table_info(inspection_assignments)").fetchall()]
    if "updated_at" not in existing_insp_cols:
        c.execute("ALTER TABLE inspection_assignments ADD COLUMN updated_at TEXT;")

    # Performance and query optimization indexes
    c.execute("CREATE INDEX IF NOT EXISTS idx_alerts_workflow ON alerts(workflow_status, severity);")
    c.execute("CREATE INDEX IF NOT EXISTS idx_alerts_slope ON alerts(slope_id);")
    c.execute("CREATE INDEX IF NOT EXISTS idx_citizen_status ON citizen_reports(status);")
    c.execute("CREATE INDEX IF NOT EXISTS idx_inspections_rank ON inspection_assignments(priority_rank, status);")
    c.execute("CREATE INDEX IF NOT EXISTS idx_inspections_slope ON inspection_assignments(slope_id);")
    c.execute("CREATE INDEX IF NOT EXISTS idx_slopes_risk ON monitored_slopes(risk_score DESC);")

    conn.commit()
    if close_at_end:
        conn.close()

if __name__ == "__main__":
    init_db()
