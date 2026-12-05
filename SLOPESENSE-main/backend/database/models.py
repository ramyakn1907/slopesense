"""
SlopeSense 2.0 SQLite Schema Extensions & National Registry Seeder
Non-destructively extends the existing slopesense.db with SlopeSense 2.0 tables:
- states, districts, subdistricts, monitoring_zones, risk_grid_cells
- terrain_features, weather_observations, rainfall_observations, weather_forecasts
- satellite_observations, deformation_observations, risk_assessments, model_registry
- ingestion_jobs, affected_assets, field_inspections
Preserves all existing v1 tables and records.
"""

import json
import datetime
from typing import List, Dict, Any
from .connection import get_sqlite_connection


def init_v2_sqlite_schema() -> Dict[str, Any]:
    conn = get_sqlite_connection()
    c = conn.cursor()

    statements = [
        """
        CREATE TABLE IF NOT EXISTS states (
            state_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            state_type TEXT NOT NULL CHECK (state_type IN ('STATE', 'UNION_TERRITORY')),
            capital TEXT NOT NULL,
            geo_zone TEXT NOT NULL,
            center_lat REAL NOT NULL,
            center_lon REAL NOT NULL,
            min_lat REAL NOT NULL,
            max_lat REAL NOT NULL,
            min_lon REAL NOT NULL,
            max_lon REAL NOT NULL,
            area_km2 REAL,
            coverage_status TEXT NOT NULL,
            model_status TEXT NOT NULL,
            nrsc_covered INTEGER DEFAULT 0,
            updated_at TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS districts (
            district_id TEXT PRIMARY KEY,
            state_id TEXT NOT NULL REFERENCES states(state_id),
            name TEXT NOT NULL,
            center_lat REAL NOT NULL,
            center_lon REAL NOT NULL,
            min_lat REAL,
            max_lat REAL,
            min_lon REAL,
            max_lon REAL,
            geo_zone TEXT,
            coverage_status TEXT NOT NULL,
            elevation_mean_m REAL,
            slope_mean_deg REAL,
            historical_landslides INTEGER DEFAULT 0,
            updated_at TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS subdistricts (
            subdistrict_id TEXT PRIMARY KEY,
            district_id TEXT NOT NULL REFERENCES districts(district_id),
            state_id TEXT NOT NULL REFERENCES states(state_id),
            name TEXT NOT NULL,
            center_lat REAL,
            center_lon REAL,
            coverage_status TEXT NOT NULL DEFAULT 'GEOGRAPHICALLY_REGISTERED'
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS monitoring_zones (
            zone_id TEXT PRIMARY KEY,
            state_id TEXT NOT NULL REFERENCES states(state_id),
            district_id TEXT REFERENCES districts(district_id),
            name TEXT NOT NULL,
            center_lat REAL NOT NULL,
            center_lon REAL NOT NULL,
            radius_km REAL DEFAULT 5.0,
            geo_zone TEXT NOT NULL,
            priority_tier TEXT DEFAULT 'STANDARD',
            created_at TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS risk_grid_cells (
            cell_id TEXT PRIMARY KEY,
            state_id TEXT NOT NULL REFERENCES states(state_id),
            district_id TEXT REFERENCES districts(district_id),
            resolution_m INTEGER NOT NULL,
            center_lat REAL NOT NULL,
            center_lon REAL NOT NULL,
            min_lat REAL NOT NULL,
            max_lat REAL NOT NULL,
            min_lon REAL NOT NULL,
            max_lon REAL NOT NULL,
            static_susceptibility REAL,
            dynamic_risk_score REAL,
            forecast_24h_score REAL,
            forecast_48h_score REAL,
            forecast_72h_score REAL,
            risk_category TEXT DEFAULT 'UNASSESSED',
            data_status TEXT DEFAULT 'INSUFFICIENT_DATA',
            updated_at TEXT NOT NULL
        );
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_grid_bbox ON risk_grid_cells(resolution_m, center_lat, center_lon);
        """,
        """
        CREATE TABLE IF NOT EXISTS terrain_features (
            feature_id TEXT PRIMARY KEY,
            location_id TEXT NOT NULL,
            state_id TEXT REFERENCES states(state_id),
            district_id TEXT REFERENCES districts(district_id),
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            elevation_m REAL,
            slope_deg REAL,
            aspect_deg REAL,
            curvature REAL,
            tpi REAL,
            tri REAL,
            lithology TEXT,
            soil_type TEXT,
            land_cover TEXT,
            drainage_dist_m REAL,
            dem_source TEXT NOT NULL,
            retrieved_at TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS weather_observations (
            obs_id TEXT PRIMARY KEY,
            source_id TEXT NOT NULL,
            state_id TEXT,
            district_id TEXT,
            station_id TEXT,
            station_name TEXT,
            latitude REAL,
            longitude REAL,
            temperature_c REAL,
            humidity_pct REAL,
            wind_speed_kmh REAL,
            pressure_hpa REAL,
            weather_condition TEXT,
            observation_timestamp TEXT NOT NULL,
            retrieved_at TEXT NOT NULL,
            data_status TEXT NOT NULL DEFAULT 'AVAILABLE',
            raw_payload TEXT
        );
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_weather_obs_loc ON weather_observations(state_id, district_id, observation_timestamp);
        """,
        """
        CREATE TABLE IF NOT EXISTS rainfall_observations (
            rain_id TEXT PRIMARY KEY,
            source_id TEXT NOT NULL,
            state_id TEXT,
            district_id TEXT,
            station_id TEXT,
            latitude REAL,
            longitude REAL,
            rain_1h_mm REAL,
            rain_3h_mm REAL,
            rain_6h_mm REAL,
            rain_12h_mm REAL,
            rain_24h_mm REAL,
            rain_48h_mm REAL,
            rain_72h_mm REAL,
            api_7d_mm REAL,
            unit TEXT NOT NULL DEFAULT 'mm',
            observation_timestamp TEXT NOT NULL,
            retrieved_at TEXT NOT NULL,
            data_status TEXT NOT NULL DEFAULT 'AVAILABLE'
        );
        """,
        """
        CREATE INDEX IF NOT EXISTS idx_rain_obs_loc ON rainfall_observations(state_id, district_id, observation_timestamp);
        """,
        """
        CREATE TABLE IF NOT EXISTS weather_forecasts (
            forecast_id TEXT PRIMARY KEY,
            source_id TEXT NOT NULL,
            state_id TEXT,
            district_id TEXT,
            latitude REAL,
            longitude REAL,
            horizon_hours INTEGER NOT NULL CHECK (horizon_hours IN (24, 48, 72)),
            forecast_rain_mm REAL,
            rain_probability_pct REAL,
            temp_min_c REAL,
            temp_max_c REAL,
            issued_at TEXT NOT NULL,
            valid_for TEXT NOT NULL,
            retrieved_at TEXT NOT NULL,
            data_status TEXT NOT NULL DEFAULT 'AVAILABLE'
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS satellite_observations (
            obs_id TEXT PRIMARY KEY,
            satellite TEXT NOT NULL,
            sensor TEXT NOT NULL,
            product_id TEXT UNIQUE NOT NULL,
            state_id TEXT,
            district_id TEXT,
            acq_timestamp TEXT NOT NULL,
            processing_timestamp TEXT,
            min_lat REAL,
            max_lat REAL,
            min_lon REAL,
            max_lon REAL,
            cloud_cover_pct REAL,
            coherence_mean REAL,
            backscatter_change_db REAL,
            processing_method TEXT,
            processing_status TEXT NOT NULL DEFAULT 'CATALOGUED',
            quality_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
            asset_url TEXT,
            preview_url TEXT,
            provenance TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS deformation_observations (
            deform_id TEXT PRIMARY KEY,
            satellite_obs_id TEXT REFERENCES satellite_observations(obs_id),
            state_id TEXT,
            district_id TEXT,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            los_velocity_mm_yr REAL,
            coherence REAL,
            processing_method TEXT NOT NULL,
            confidence_status TEXT NOT NULL DEFAULT 'LOW_UNVERIFIED',
            verification_status TEXT NOT NULL DEFAULT 'PENDING_HUMAN_VERIFICATION',
            acq_timestamp TEXT NOT NULL,
            processed_at TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS risk_assessments (
            assessment_id TEXT PRIMARY KEY,
            location_id TEXT NOT NULL,
            state_id TEXT,
            district_id TEXT,
            assessment_type TEXT NOT NULL CHECK (assessment_type IN ('susceptibility', 'current', 'forecast')),
            prediction_horizon TEXT NOT NULL DEFAULT 'current',
            risk_category TEXT NOT NULL,
            risk_score REAL,
            calibrated_probability REAL,
            model_version TEXT NOT NULL,
            regional_validation_status TEXT NOT NULL,
            confidence REAL,
            uncertainty REAL,
            data_quality TEXT NOT NULL,
            observation_timestamp TEXT,
            forecast_timestamp TEXT,
            contributing_factors TEXT,
            source_references TEXT,
            created_at TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS model_registry (
            model_id TEXT PRIMARY KEY,
            model_name TEXT NOT NULL,
            geo_zone TEXT NOT NULL,
            algorithm TEXT NOT NULL,
            version TEXT NOT NULL,
            validation_strategy TEXT NOT NULL,
            roc_auc REAL,
            pr_auc REAL,
            precision_score REAL,
            recall_score REAL,
            f1_score REAL,
            calibration_status TEXT NOT NULL,
            trained_on_region TEXT NOT NULL,
            artifact_path TEXT,
            limitations TEXT,
            evaluated_at TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS ingestion_jobs (
            job_id TEXT PRIMARY KEY,
            source_id TEXT NOT NULL,
            status TEXT NOT NULL,
            records_ingested INTEGER DEFAULT 0,
            error_message TEXT,
            started_at TEXT NOT NULL,
            finished_at TEXT,
            metadata TEXT
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS affected_assets (
            id TEXT PRIMARY KEY,
            assessment_id TEXT,
            asset_type TEXT NOT NULL,
            asset_name TEXT NOT NULL,
            state_id TEXT,
            district_id TEXT,
            latitude REAL NOT NULL,
            longitude REAL NOT NULL,
            distance_m REAL NOT NULL,
            exposure_tier TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS field_inspections (
            inspection_id TEXT PRIMARY KEY,
            slope_id TEXT,
            state_id TEXT,
            district_id TEXT,
            location_name TEXT NOT NULL,
            priority_tier TEXT NOT NULL,
            assigned_team TEXT,
            status TEXT NOT NULL DEFAULT 'ASSIGNED',
            notes TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        """,
    ]

    for stmt in statements:
        c.execute(stmt)

    conn.commit()
    conn.close()
    return {"status": "ok", "tables_ensured": 16}
