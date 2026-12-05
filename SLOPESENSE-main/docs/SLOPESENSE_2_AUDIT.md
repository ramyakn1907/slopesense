# SlopeSense 2.0 — Complete Repository Audit & Migration Plan

**Audit Date:** 2026-12-05  
**Target Upgrade:** SlopeSense 1.x (Sikkim / Northeast Pilot) → **SlopeSense 2.0** (India-Wide National Landslide Intelligence & Disaster Response Platform)

---

## 1. Executive Summary

SlopeSense 1.x is a functional full-stack geospatial disaster intelligence pilot centered on **Sikkim** (`27.05°N–27.55°N, 88.06°E–88.89°E`) with preliminary records for **Meghalaya** and **Arunachal Pradesh**. It combines a monolithic FastAPI backend (`backend/main.py`, 2,269 lines, 41 routes), a Dijkstra road-routing engine (`backend/routing.py`), a SQLite database (`SlopeSense_Data/processed/slopesense.db`), a 12-script geospatial/ML pipeline (`SlopeSense_Data/scripts/00_*`–`11_*`), and an 11-view React 19 + Vite + Leaflet frontend (`frontend/src/`).

Transitioning to **SlopeSense 2.0** requires removing all Sikkim-only and Northeast-only hardcoding, introducing a national administrative hierarchy (India → States/UTs → Districts → Sub-districts → Monitoring Zones → Multi-Resolution Risk Grid Cells → Monitored Slopes), building modular external data connectors (IMD, NASA GPM IMERG, Sentinel-1, Sentinel-2, ISRO/NRSC), upgrading the ML engine to decouple static susceptibility from dynamic rainfall/forecast risk with local explanations (SHAP/tree-path) and regional calibration status, enforcing real JWT/session RBAC, migrating SQLite → PostgreSQL + PostGIS, and redesigning the UI into a national command centre.

---

## 2. Inventory of Existing Implementation

| Layer | File(s) | Current State |
| :--- | :--- | :--- |
| **Backend API** | `backend/main.py` (2,269 lines) | 41 `@app` route handlers in a single file; handles health, stats, states, datasets, landslides, slopes, infra, settlements, roads, ML risk prediction, digital twin simulator, satellite matches/changes, impact assessment, Dijkstra route planner, alerts lifecycle, citizen reports (with photo upload), inspections, and copilot. |
| **Database** | `backend/database.py` (294 lines), `SlopeSense_Data/processed/slopesense.db` | SQLite with 11 tables: `data_sources` (17), `monitored_slopes` (18), `landslide_events` (222), `critical_infrastructure` (90), `settlements` (131), `satellite_matches` (58), `change_candidates` (3), `alerts` (26), `citizen_reports` (52), `inspection_assignments` (20), `audit_logs` (587). |
| **PostGIS Blueprint** | `SlopeSense_Data/database_schema.sql` (45 lines) | Design-only PostgreSQL + PostGIS DDL (`locations`, `landslide_events`, `satellite_scenes`, `weather_observations`, etc.); not connected or migrated yet. |
| **Routing Engine** | `backend/routing.py` (319 lines) | `RoadNetworkGraph` builds an undirected graph from `SlopeSense_Data/raw/roads/sikkim_roads.geojson` using `scipy.spatial.cKDTree` and Dijkstra with hazard-avoidance penalties. |
| **ML Model** | `SlopeSense_Data/processed/ml_dataset/landslide_risk_rf_model.pkl`, `model_evaluation_report.json` | `SlopeSense-RF-v2.0-SpatialBlock` (`RandomForestClassifier`, 150 trees, `max_depth=7`, 5-fold Spatial Block CV on 555 Sikkim samples: ROC-AUC `0.914`, PR-AUC `0.7797`, Precision `0.7679`, Recall `0.731`). |
| **Frontend** | `frontend/src/App.jsx`, `frontend/src/api.js`, `frontend/src/views/*`, `frontend/src/components/*` | React `19.2.8`, Vite `8.3.0`, Leaflet `1.9.4`, Lucide `1.59.0`. 3 modes (`landing`, `state-select`, `dashboard`) with 9 dashboard tabs and dark/light theme. `node_modules` not currently installed. |
| **Tests** | `backend/test_api.py` (769 lines) | `unittest` suite using FastAPI `TestClient`. Blocked from running in current Windows host environment by Application Control policy on `numpy.random._mt19937` DLL. |

---

## 3. Detailed Audit Findings

### 3.1 Working Features (Preserve & Upgrade)
- **SQLite Spatial & Operational Persistence:** All 11 tables in `slopesense.db` are populated with real Sikkim/Meghalaya/Arunachal records and audit logs.
- **ML Inference & Digital Twin Simulator:** `/api/predict/risk` and `/api/simulator/scenario` run live Random Forest inference and tag simulated scenarios.
- **Topological Dijkstra Routing:** `/api/impact/route-planner` computes shortest paths over real OSM road geometry (`sikkim_roads.geojson`) with hazard-avoidance penalties.
- **Alert Lifecycle:** `DRAFT → REVIEW → ISSUE → ACKNOWLEDGE → ESCALATE → RESOLVE` state machine with `audit_logs` recording.
- **Citizen Reporting & Inspections:** Photo upload (`POST /api/citizen-reports/upload-photo`), report queue, and engineering inspection assignments.
- **Database-Grounded Copilot:** `/api/copilot/query` retrieves real database records by `slope_id` or keyword and discloses missing data.

### 3.2 Incomplete Features
- **National Geography:** Only 3 states (`Sikkim`, `Meghalaya`, `Arunachal Pradesh`) exist in `/api/states`, and `statesConfig.js` only lists the 8 Northeast states. No district/sub-district/risk-grid hierarchy exists.
- **Live Weather & Forecast Separation:** No live IMD or NASA GPM IMERG ingestion connectors exist; `/api/predict/risk` accepts manual weather inputs or uses static baseline constants (`precip_24h_mm=25.0`, `precip_72h_mm=70.0` in `simulate_rainfall_scenario`).
- **Freshness & Reliability Engine:** No `freshness_service.py` exists to track `AVAILABLE`, `DELAYED`, `STALE`, `UNAVAILABLE`, `ERROR`, or `NOT_CONFIGURED` states per source.
- **Satellite Pipeline:** `satellite_matches` and `change_candidates` are static seeded/batch records; no live Sentinel-1 SAR / Sentinel-2 optical STAC connectors or async background jobs exist.
- **PostgreSQL + PostGIS:** `SlopeSense_Data/database_schema.sql` is an unapplied draft; no Alembic migrations or SQLite-to-PostGIS migration scripts exist.

### 3.3 Broken / Stale Integrations & Drift
- **Documentation vs. Model Drift:** `README.md`, `SlopeSense_Data/data_quality_report.md`, and `backend/main.py#L811` cite `v1.0` holdout metrics (`ROC-AUC: 0.9313`), whereas `model_evaluation_report.json` holds `SlopeSense-RF-v2.0-SpatialBlock` (`ROC-AUC: 0.914`). `SlopeSense_Data/README.md` still claims *"nothing downloaded"*.
- **Global Feature Importances Used as Local Explanations:** `/api/predict/risk` (`main.py#L681-L703`) returns global `feature_importances` from `model_evaluation_report.json` + hardcoded thresholds (`slope_deg > 35`, `precip_72h_mm > 100`) as `top_contributing_factors` for individual predictions.

### 3.4 Duplicate / Conflicting Implementations
- **Hardcoded Detour vs. Real Dijkstra Routing:** `/api/impact/assess` (`main.py#L1018-L1026`) still returns hardcoded `estimated_detour_minutes: 75` and `"Via Ravangla-Legship Alternate Highway or Naya Bazaar Link"` when `road_closure_sim=True`, contradicting `/api/impact/route-planner` (`routing.py`).
- **Duplicate `haversine_m`:** Defined separately in both `backend/main.py#L90` and `backend/routing.py#L33`.

### 3.5 Hardcoded Coordinates & Geographic Restrictions
- `backend/main.py`: `ROADS_PATH` hardcodes `sikkim_roads.geojson`; `/api/system/stats` defaults to Sikkim bounding box (`88.06–88.89°E, 27.05–27.65°N`); `/api/states` hardcodes only 3 states; `/api/impact/assess` hardcodes West Sikkim detour text; `/api/copilot/query` hardcodes `"Sikkim"` in slope summaries (`L1932`) and general queries (`L1979`).
- `backend/routing.py`: `find_route` rejects any coordinates outside `26.5°N–28.5°N, 87.5°E–89.5°E` (`L129-L130`).
- `frontend/src/data/statesConfig.js`: Covers only 8 Northeast states (`DEFAULT_STATE_ID = 'sikkim'`).
- `frontend/src/views/ImpactAssessmentView.jsx`, `DisasterCopilotView.jsx`, `ModelHealthView.jsx`, `StateSelectionView.jsx`: Hardcode Sikkim presets, slope IDs (`SLOPE_001`–`SLOPE_006`), and Sikkim SSDMA phone/labels.

### 3.6 Historical-Only Data Dependencies
- Rainfall features in `slopesense.db` and `SlopeSense_Data/raw/rainfall/` are 2021 monsoon CSVs (`SK_*_2021_monsoon.csv`).
- Landslide inventory is primarily Banerjee et al. (2023) southern Sikkim (185 events) plus 37 Meghalaya/Arunachal events.
- No live weather observation or forecast tables exist in `slopesense.db`.

### 3.7 UI/UX Problems
- Navigation is split across 3 disconnected modes (`landing` → `state-select` → 9-tab `dashboard`) tailored to a Northeast pilot rather than an India-wide command centre.
- No India-wide interactive map with state/district drill-down, viewport-based risk grid loading, or separate Historical / Live / Forecast mode toggles.
- `frontend/node_modules` is missing; `oxlint` and `vite build` cannot run until dependencies are installed.

### 3.8 Security Issues
- **Client-Trusted RBAC (`CRITICAL`):** `main.py` endpoints (`review`, `issue`, `escalate`, `resolve`, `citizen-reports/{id}`, `inspections`) authorize via a raw `X-Auth-Role` HTTP header (`L1235, L1281, L1370, L1408, L1611, L1727, L1774`), which any client can spoof.
- **Permissive CORS (`HIGH`):** `allow_origins=["*"]` with `allow_credentials=True` (`main.py#L45-L51`).
- **No Upload Size/MIME Hardening or Rate Limiting:** Citizen photo upload lacks strict size/type enforcement and environment-driven secret management.
- **Unauthenticated Admin/Ingestion Operations:** Need JWT/session RBAC before exposing `/api/v2/ingestion/run/{source}`.

### 3.9 Performance Bottlenecks
- **Monolithic `main.py` (2,269 lines):** All routes, Pydantic models, ML loading, and Copilot logic in one file.
- **Full-Table Scans in Python:** Endpoints like `/api/impact/assess` and `/api/copilot/query` load all `critical_infrastructure` and `settlements` rows into Python and compute Haversine in loops instead of using spatial indexes (PostGIS `GIST` / bounding-box prefilters).
- **Synchronous Request Handling:** No background worker/job queue for satellite or raster processing.

### 3.10 Missing Test Coverage
- No `pytest` suite covering `/api/v2/*`, JWT auth/RBAC, freshness service, external connectors (IMD, GPM, Sentinel-1/2, NRSC), or PostGIS spatial queries.
- No frontend unit/component tests (React Testing Library) or Playwright E2E tests.

---

## 4. Phased Migration Plan (Phases 2–10)

- **Phase 2:** Modularize `backend/`, implement PostgreSQL + PostGIS schema & Alembic/SQLite migration scripts, and build the India-wide administrative registry (all 28 States + 8 UTs + districts + multi-resolution risk grid + `/api/v2/states`, `/api/v2/districts`, `/api/v2/national/*`).
- **Phase 3:** Integrate ISRO/NRSC Landslide Atlas connector/catalog & terrain metadata expansion.
- **Phase 4:** Build `backend/ingestion/base_connector.py`, `imd_connector.py`, `gpm_connector.py`, `backend/services/freshness_service.py`, and `/api/v2/live/*` + `/api/v2/sources/*`.
- **Phase 5:** Build `backend/intelligence/` (`susceptibility_engine.py`, `rainfall_engine.py`, `dynamic_risk_engine.py`, `uncertainty_engine.py`, `explanation_engine.py` with tree-path/SHAP local attribution) and `/api/v2/predict/*` + `/api/v2/models/*`.
- **Phase 6:** Build `sentinel1_connector.py`, `sentinel2_connector.py`, async background job tracking, and `/api/v2/satellite/*`.
- **Phase 7:** Remove Sikkim bounding-box lock from `routing.py`, generalize impact assessment nationwide, and eliminate hardcoded detour strings.
- **Phase 8:** Implement JWT/session RBAC (`backend/services/auth_service.py`), separate AI risk candidates vs. internal alerts vs. official warnings, and upgrade Disaster Copilot to query live weather, forecasts, freshness, and national districts.
- **Phase 9:** Redesign `frontend/` into the 6-section Dark Navy National Command Centre (National Command Centre, Live Risk Intelligence, AI Prediction & Analysis, Satellite Intelligence, Disaster Response, Data & Model Health) with India-wide map, viewport loading, and preserved Digital Twin / Copilot / Citizen Reporting.
- **Phase 10:** Add `pytest`, React Testing Library, Playwright E2E tests, `.env.example`, `Dockerfile`, `docker-compose.yml`, and complete `docs/` deliverables.
