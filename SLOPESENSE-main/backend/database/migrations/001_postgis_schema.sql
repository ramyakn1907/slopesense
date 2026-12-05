-- SlopeSense 2.0 Production Schema (PostgreSQL + PostGIS)
-- Preserves all v1.x operational entities and introduces national hierarchy,
-- multi-resolution spatial risk grids, live weather/rainfall, forecasts,
-- Sentinel-1/2 observations, deformation tracking, and model registry.

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS states (
    state_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    state_type TEXT NOT NULL CHECK (state_type IN ('STATE', 'UNION_TERRITORY')),
    capital TEXT NOT NULL,
    geo_zone TEXT NOT NULL,
    center_geom geometry(Point, 4326) NOT NULL,
    bbox_geom geometry(Polygon, 4326) NOT NULL,
    area_km2 NUMERIC,
    coverage_status TEXT NOT NULL,
    model_status TEXT NOT NULL,
    nrsc_covered BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_states_center_gist ON states USING GIST(center_geom);
CREATE INDEX IF NOT EXISTS idx_states_bbox_gist ON states USING GIST(bbox_geom);

CREATE TABLE IF NOT EXISTS districts (
    district_id TEXT PRIMARY KEY,
    state_id TEXT NOT NULL REFERENCES states(state_id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    center_geom geometry(Point, 4326) NOT NULL,
    bbox_geom geometry(Polygon, 4326),
    geo_zone TEXT,
    coverage_status TEXT NOT NULL,
    elevation_mean_m NUMERIC,
    slope_mean_deg NUMERIC,
    historical_landslides INT DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_districts_center_gist ON districts USING GIST(center_geom);

CREATE TABLE IF NOT EXISTS subdistricts (
    subdistrict_id TEXT PRIMARY KEY,
    district_id TEXT NOT NULL REFERENCES districts(district_id) ON DELETE CASCADE,
    state_id TEXT NOT NULL REFERENCES states(state_id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    center_geom geometry(Point, 4326),
    coverage_status TEXT NOT NULL DEFAULT 'GEOGRAPHICALLY_REGISTERED'
);

CREATE TABLE IF NOT EXISTS monitoring_zones (
    zone_id TEXT PRIMARY KEY,
    state_id TEXT NOT NULL REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    name TEXT NOT NULL,
    center_geom geometry(Point, 4326) NOT NULL,
    radius_km NUMERIC DEFAULT 5.0,
    geo_zone TEXT NOT NULL,
    priority_tier TEXT DEFAULT 'STANDARD',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_monitoring_zones_gist ON monitoring_zones USING GIST(center_geom);

CREATE TABLE IF NOT EXISTS risk_grid_cells (
    cell_id TEXT PRIMARY KEY,
    state_id TEXT NOT NULL REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    resolution_m INT NOT NULL,
    center_geom geometry(Point, 4326) NOT NULL,
    cell_geom geometry(Polygon, 4326) NOT NULL,
    static_susceptibility NUMERIC,
    dynamic_risk_score NUMERIC,
    forecast_24h_score NUMERIC,
    forecast_48h_score NUMERIC,
    forecast_72h_score NUMERIC,
    risk_category TEXT DEFAULT 'UNASSESSED',
    data_status TEXT DEFAULT 'INSUFFICIENT_DATA',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_risk_grid_cell_gist ON risk_grid_cells USING GIST(cell_geom);
CREATE INDEX IF NOT EXISTS idx_risk_grid_res ON risk_grid_cells(resolution_m);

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
    record_count INT,
    last_retrieved_at TIMESTAMPTZ,
    limitations TEXT
);

CREATE TABLE IF NOT EXISTS landslide_events (
    event_id TEXT PRIMARY KEY,
    source_id TEXT REFERENCES data_sources(source_id),
    publisher TEXT,
    license TEXT,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    geom geometry(Point, 4326) NOT NULL,
    landslide_type TEXT,
    trigger TEXT,
    event_date TEXT,
    verification_status TEXT NOT NULL,
    provenance TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_landslide_events_gist ON landslide_events USING GIST(geom);

CREATE TABLE IF NOT EXISTS monitored_slopes (
    slope_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    district TEXT NOT NULL,
    state TEXT NOT NULL,
    geom geometry(Point, 4326) NOT NULL,
    elevation_m NUMERIC,
    slope_deg NUMERIC,
    aspect_deg NUMERIC,
    tri NUMERIC,
    tpi NUMERIC,
    dist_to_road_m NUMERIC,
    nearest_road TEXT,
    settlement_near TEXT,
    hazard_level TEXT DEFAULT 'LOW',
    susceptibility_score NUMERIC,
    current_hazard_score NUMERIC,
    risk_score NUMERIC,
    last_updated TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_monitored_slopes_gist ON monitored_slopes USING GIST(geom);

CREATE TABLE IF NOT EXISTS terrain_features (
    feature_id TEXT PRIMARY KEY,
    location_id TEXT NOT NULL,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    geom geometry(Point, 4326) NOT NULL,
    elevation_m NUMERIC,
    slope_deg NUMERIC,
    aspect_deg NUMERIC,
    curvature NUMERIC,
    tpi NUMERIC,
    tri NUMERIC,
    lithology TEXT,
    soil_type TEXT,
    land_cover TEXT,
    drainage_dist_m NUMERIC,
    dem_source TEXT NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_terrain_features_gist ON terrain_features USING GIST(geom);

CREATE TABLE IF NOT EXISTS weather_observations (
    obs_id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    station_id TEXT,
    station_name TEXT,
    geom geometry(Point, 4326),
    temperature_c NUMERIC,
    humidity_pct NUMERIC,
    wind_speed_kmh NUMERIC,
    pressure_hpa NUMERIC,
    weather_condition TEXT,
    observation_timestamp TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    data_status TEXT NOT NULL DEFAULT 'AVAILABLE',
    raw_payload JSONB
);
CREATE INDEX IF NOT EXISTS idx_weather_obs_time ON weather_observations(state_id, district_id, observation_timestamp DESC);

CREATE TABLE IF NOT EXISTS rainfall_observations (
    rain_id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    station_id TEXT,
    geom geometry(Point, 4326),
    rain_1h_mm NUMERIC,
    rain_3h_mm NUMERIC,
    rain_6h_mm NUMERIC,
    rain_12h_mm NUMERIC,
    rain_24h_mm NUMERIC,
    rain_48h_mm NUMERIC,
    rain_72h_mm NUMERIC,
    api_7d_mm NUMERIC,
    unit TEXT NOT NULL DEFAULT 'mm',
    observation_timestamp TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    data_status TEXT NOT NULL DEFAULT 'AVAILABLE'
);
CREATE INDEX IF NOT EXISTS idx_rainfall_obs_time ON rainfall_observations(state_id, district_id, observation_timestamp DESC);

CREATE TABLE IF NOT EXISTS weather_forecasts (
    forecast_id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    geom geometry(Point, 4326),
    horizon_hours INT NOT NULL CHECK (horizon_hours IN (24, 48, 72)),
    forecast_rain_mm NUMERIC,
    rain_probability_pct NUMERIC,
    temp_min_c NUMERIC,
    temp_max_c NUMERIC,
    issued_at TIMESTAMPTZ NOT NULL,
    valid_for TIMESTAMPTZ NOT NULL,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    data_status TEXT NOT NULL DEFAULT 'AVAILABLE'
);

CREATE TABLE IF NOT EXISTS satellite_observations (
    obs_id TEXT PRIMARY KEY,
    satellite TEXT NOT NULL,
    sensor TEXT NOT NULL,
    product_id TEXT UNIQUE NOT NULL,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    acq_timestamp TIMESTAMPTZ NOT NULL,
    processing_timestamp TIMESTAMPTZ,
    footprint geometry(Polygon, 4326),
    cloud_cover_pct NUMERIC,
    coherence_mean NUMERIC,
    backscatter_change_db NUMERIC,
    processing_method TEXT,
    processing_status TEXT NOT NULL DEFAULT 'CATALOGUED',
    quality_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
    asset_url TEXT,
    preview_url TEXT,
    provenance TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sat_obs_footprint ON satellite_observations USING GIST(footprint);

CREATE TABLE IF NOT EXISTS deformation_observations (
    deform_id TEXT PRIMARY KEY,
    satellite_obs_id TEXT REFERENCES satellite_observations(obs_id),
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    geom geometry(Point, 4326) NOT NULL,
    los_velocity_mm_yr NUMERIC,
    coherence NUMERIC,
    processing_method TEXT NOT NULL,
    confidence_status TEXT NOT NULL DEFAULT 'LOW_UNVERIFIED',
    verification_status TEXT NOT NULL DEFAULT 'PENDING_HUMAN_VERIFICATION',
    acq_timestamp TIMESTAMPTZ NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_deform_obs_gist ON deformation_observations USING GIST(geom);

CREATE TABLE IF NOT EXISTS change_candidates (
    candidate_id TEXT PRIMARY KEY,
    location_name TEXT,
    geom geometry(Point, 4326) NOT NULL,
    pre_scene_id TEXT,
    post_scene_id TEXT,
    detection_method TEXT,
    ndvi_drop_score NUMERIC,
    confidence_level TEXT,
    verification_status TEXT DEFAULT 'CANDIDATE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS risk_assessments (
    assessment_id TEXT PRIMARY KEY,
    location_id TEXT NOT NULL,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    assessment_type TEXT NOT NULL CHECK (assessment_type IN ('susceptibility', 'current', 'forecast')),
    prediction_horizon TEXT NOT NULL DEFAULT 'current',
    risk_category TEXT NOT NULL,
    risk_score NUMERIC,
    calibrated_probability NUMERIC,
    model_version TEXT NOT NULL,
    regional_validation_status TEXT NOT NULL,
    confidence NUMERIC,
    uncertainty NUMERIC,
    data_quality TEXT NOT NULL,
    observation_timestamp TIMESTAMPTZ,
    forecast_timestamp TIMESTAMPTZ,
    contributing_factors JSONB,
    source_references JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS model_registry (
    model_id TEXT PRIMARY KEY,
    model_name TEXT NOT NULL,
    geo_zone TEXT NOT NULL,
    algorithm TEXT NOT NULL,
    version TEXT NOT NULL,
    validation_strategy TEXT NOT NULL,
    roc_auc NUMERIC,
    pr_auc NUMERIC,
    precision_score NUMERIC,
    recall_score NUMERIC,
    f1_score NUMERIC,
    calibration_status TEXT NOT NULL,
    trained_on_region TEXT NOT NULL,
    artifact_path TEXT,
    limitations TEXT,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ingestion_jobs (
    job_id TEXT PRIMARY KEY,
    source_id TEXT NOT NULL,
    status TEXT NOT NULL,
    records_ingested INT DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMPTZ NOT NULL,
    finished_at TIMESTAMPTZ,
    metadata JSONB
);

CREATE TABLE IF NOT EXISTS affected_assets (
    id TEXT PRIMARY KEY,
    assessment_id TEXT REFERENCES risk_assessments(assessment_id),
    asset_type TEXT NOT NULL,
    asset_name TEXT NOT NULL,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    geom geometry(Point, 4326) NOT NULL,
    distance_m NUMERIC NOT NULL,
    exposure_tier TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS alerts (
    alert_id TEXT PRIMARY KEY,
    slope_id TEXT,
    location_name TEXT,
    severity TEXT,
    hazard_score NUMERIC,
    message TEXT,
    recommended_action TEXT,
    workflow_status TEXT NOT NULL DEFAULT 'DRAFT',
    alert_tier TEXT NOT NULL DEFAULT 'AI_RISK_CANDIDATE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    issued_at TIMESTAMPTZ,
    acknowledged_by TEXT,
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS citizen_reports (
    report_id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    geom geometry(Point, 4326) NOT NULL,
    location_name TEXT,
    observation_time TIMESTAMPTZ,
    photo_url TEXT,
    verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS field_inspections (
    inspection_id TEXT PRIMARY KEY,
    slope_id TEXT,
    state_id TEXT REFERENCES states(state_id),
    district_id TEXT REFERENCES districts(district_id),
    location_name TEXT NOT NULL,
    priority_tier TEXT NOT NULL,
    assigned_team TEXT,
    status TEXT NOT NULL DEFAULT 'ASSIGNED',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    log_id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
    user_action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    details TEXT
);
