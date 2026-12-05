-- SlopeSense proposed schema (PostgreSQL + PostGIS). DESIGN ONLY - no data loaded. Large rasters stay on disk/object storage; DB stores paths + metadata.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TYPE verification_status AS ENUM ('unverified','reported','source_confirmed','field_verified','rejected');

CREATE TABLE data_sources(source_id TEXT PRIMARY KEY, name TEXT NOT NULL, publisher TEXT, url TEXT, licence TEXT, access_notes TEXT, retrieved_at TIMESTAMPTZ);
CREATE TABLE locations(location_id BIGSERIAL PRIMARY KEY, name TEXT, state TEXT, district TEXT, geom geometry(Point,4326), boundary geometry(MultiPolygon,4326));
CREATE INDEX ON locations USING GIST(geom);

CREATE TABLE landslide_events(
  event_id BIGSERIAL PRIMARY KEY, source_id TEXT REFERENCES data_sources, source_event_id TEXT,
  geom geometry(Point,4326), outline geometry(MultiPolygon,4326), coord_accuracy_km NUMERIC,
  event_time TIMESTAMPTZ, time_precision TEXT CHECK (time_precision IN ('minute','hour','day','month','unknown')),
  landslide_type TEXT, trigger TEXT, fatalities INT, injured INT, notes TEXT,
  verification verification_status NOT NULL DEFAULT 'unverified', raw_record JSONB,
  UNIQUE(source_id, source_event_id));
CREATE INDEX ON landslide_events USING GIST(geom);

CREATE TABLE satellite_scenes(scene_id BIGSERIAL PRIMARY KEY, satellite TEXT, sensor TEXT, product_id TEXT UNIQUE, acq_time TIMESTAMPTZ, footprint geometry(Polygon,4326),
  cloud_cover_pct NUMERIC, resolution_m NUMERIC, processing_level TEXT, file_uri TEXT, downloaded BOOLEAN DEFAULT FALSE, source_id TEXT REFERENCES data_sources);
CREATE INDEX ON satellite_scenes USING GIST(footprint);
CREATE TABLE event_scene_matches(event_id BIGINT REFERENCES landslide_events, scene_id BIGINT REFERENCES satellite_scenes, role TEXT CHECK (role IN ('pre','post')), usability TEXT, PRIMARY KEY(event_id,scene_id,role));

CREATE TABLE detected_changes(change_id BIGSERIAL PRIMARY KEY, pre_scene BIGINT REFERENCES satellite_scenes, post_scene BIGINT REFERENCES satellite_scenes,
  geom geometry(MultiPolygon,4326), method TEXT, method_version TEXT, score NUMERIC, status TEXT NOT NULL DEFAULT 'candidate' CHECK (status IN ('candidate','validated','false_positive')),
  matched_event BIGINT REFERENCES landslide_events, created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX ON detected_changes USING GIST(geom);

CREATE TABLE terrain_features(location_id BIGINT REFERENCES locations, elevation_m NUMERIC, slope_deg NUMERIC, aspect_deg NUMERIC, curvature NUMERIC, dem_source TEXT REFERENCES data_sources, PRIMARY KEY(location_id,dem_source));
CREATE TABLE weather_observations(obs_id BIGSERIAL PRIMARY KEY, location_id BIGINT REFERENCES locations, valid_start TIMESTAMPTZ, valid_end TIMESTAMPTZ, variable TEXT, value NUMERIC, unit TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('observation','estimate','forecast')), issued_at TIMESTAMPTZ, source_id TEXT REFERENCES data_sources);  -- issued_at prevents post-event leakage
CREATE INDEX ON weather_observations(location_id, valid_start);
CREATE TABLE geology_landcover(gid BIGSERIAL PRIMARY KEY, layer TEXT, class_code TEXT, class_name TEXT, epoch DATE, geom geometry(MultiPolygon,4326), source_id TEXT REFERENCES data_sources);
CREATE INDEX ON geology_landcover USING GIST(geom);

CREATE TABLE roads(road_id BIGSERIAL PRIMARY KEY, osm_id BIGINT, name TEXT, highway_class TEXT, geom geometry(LineString,4326), snapshot_date DATE, source_id TEXT REFERENCES data_sources);
CREATE TABLE settlements(settlement_id BIGSERIAL PRIMARY KEY, name TEXT, population INT, geom geometry(Point,4326), source_id TEXT REFERENCES data_sources);
CREATE TABLE infrastructure(infra_id BIGSERIAL PRIMARY KEY, kind TEXT, name TEXT, geom geometry(Geometry,4326), source_id TEXT REFERENCES data_sources);
CREATE INDEX ON roads USING GIST(geom); CREATE INDEX ON settlements USING GIST(geom); CREATE INDEX ON infrastructure USING GIST(geom);

CREATE TABLE risk_assessments(risk_id BIGSERIAL PRIMARY KEY, location_id BIGINT REFERENCES locations, kind TEXT CHECK (kind IN ('susceptibility','current_risk','impact')), score NUMERIC,
  model_id TEXT, issued_at TIMESTAMPTZ, valid_from TIMESTAMPTZ, valid_to TIMESTAMPTZ, inputs JSONB);
CREATE TABLE alerts(alert_id BIGSERIAL PRIMARY KEY, risk_id BIGINT REFERENCES risk_assessments, level TEXT, issued_at TIMESTAMPTZ, message TEXT, status TEXT);
CREATE TABLE citizen_reports(report_id BIGSERIAL PRIMARY KEY, geom geometry(Point,4326), reported_at TIMESTAMPTZ, description TEXT, media_uri TEXT, verification verification_status NOT NULL DEFAULT 'unverified', matched_event BIGINT REFERENCES landslide_events);
CREATE TABLE field_verifications(verif_id BIGSERIAL PRIMARY KEY, event_id BIGINT REFERENCES landslide_events, change_id BIGINT REFERENCES detected_changes, verified_by TEXT, verified_at TIMESTAMPTZ, outcome TEXT, evidence_uri TEXT, notes TEXT);
CREATE TABLE model_evaluations(eval_id BIGSERIAL PRIMARY KEY, model_id TEXT, task TEXT, split_scheme TEXT, metric TEXT, value NUMERIC, n_pos INT, n_neg INT, evaluated_at TIMESTAMPTZ DEFAULT now(), notes TEXT);
