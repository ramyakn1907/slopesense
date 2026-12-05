# SlopeSense — AI-Powered Landslide Intelligence & Early-Warning Platform
## For Northeast India (Sikkim Pilot Region)

SlopeSense is an end-to-end disaster intelligence web platform designed to collect real geospatial datasets, evaluate terrain susceptibility, predict time-dependent landslide hazard under monsoon rainfall, detect landscape changes from satellite observations, simulate cloudburst scenarios, assess lifeline infrastructure impacts, and assist disaster response authorities.

---

## 1. System Architecture

```
[ Authoritative Data Sources ]
  • Copernicus DEM GLO-30 (30m Elevation)
  • Zenodo 8169506 (185 Verified Sikkim Landslide Points & Polygons)
  • OpenStreetMap (66 Health Facilities, 106 Settlements, 4,017 Road Corridors)
  • Open-Meteo & IMD (920 Daily Monsoon Rainfall Records)
  • Sentinel-2 L2A STAC (40 Pre/Post Matched Satellite Scenes)
               │
               ▼
[ Geospatial Processing & Feature Extraction ]
  • Reprojection to Metric UTM Zone 45N (EPSG:32645)
  • Terrain Derivatives: Elevation, Slope (°), Aspect, Hillshade, TPI, TRI
  • Road Proximity & Hydrological Accumulations
               │
               ▼
[ Machine Learning Risk Prediction Engine ]
  • Balanced Random Forest Classifier (150 trees, max depth 7)
  • Real Holdout Validation: ROC-AUC 0.9313 | PR-AUC 0.8671 | F1 0.8041
  • Explainable AI (XAI) Feature Attribution Weights
               │
               ▼
[ FastAPI Backend REST Service (Port 8000) ]
  • 14 Endpoints: Prediction, Simulator, Satellite, Impact, Alerts, Copilot
  • SQLite Spatial Persistence & Traceable Audit Logs
               │
               ▼
[ React + Leaflet GIS Frontend (Port 5173) ]
  • 10 Integrated Operational Modules with Ultra-Modern Glassmorphism UI
```

---

## 2. Quickstart Instructions

### Prerequisites
- Python 3.10+ (with `fastapi`, `uvicorn`, `geopandas`, `rasterio`, `shapely`, `pyproj`, `scikit-learn`)
- Node.js 18+ and `npm`

### Step 1: Start the Backend REST API
Open a terminal in the project directory:
```bash
cd backend
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```
API Documentation will be available at: `http://127.0.0.1:8000/docs`

### Step 2: Start the Web Application Frontend
Open a second terminal in the project directory:
```bash
cd frontend
npm install
npm run dev
```
Open your browser to: `http://127.0.0.1:5173/`

---

## 3. Running Automated Tests

To run the complete automated test suite verifying all 14 REST endpoints, ML model inference, Digital Twin simulation, and copilot retrieval:
```bash
cd backend
python test_api.py
```
Expected output:
```text
Ran 12 tests in 0.12s
OK (All 12 backend tests passed)
```

---

## 4. Operational Modules

1. **Command Centre**: Operational control center with live KPI tiles, interactive 5-layer Leaflet GIS risk map, monitored slope corridors, and active early-warning action feed.
2. **AI Risk Analysis**: Real-time multi-factor ML risk inference decoupling static terrain susceptibility from time-dependent hydrometeorological hazard, with explainable feature importance bars.
3. **Satellite Intelligence**: Ingests Sentinel-2 L2A optical scenes from AWS Earth Search STAC, filters monsoon cloud cover, and visualizes candidate landscape change scars.
4. **Impact Assessment**: Spatial analysis evaluating nearby road lifelines, settlements, and hospitals, including a hypothetical road-closure routing detour simulator.
5. **Digital Twin & Simulator**: Interactive slope digital twin with real-time sliders for 24h, 48h, 72h rainfall and antecedent moisture, calculating dynamic hazard escalation with explicit `SIMULATED SCENARIO` provenance tags.
6. **AI Disaster Copilot**: Conversational disaster assistant retrieving real database records and providing evidence-backed answers with cited sources.
7. **Alerts & Early Warning**: Full alert lifecycle (Low, Moderate, High, Critical) with acknowledgment, escalation, and resolution workflows.
8. **Citizen Reports & Field Ops**: Public field observation submission form (ground cracks, rockfall, soil movement) paired with an authorized engineering review queue and inspection priorities.
9. **Dataset Explorer**: Official register of all 8 candidate and acquired datasets with transparent lifecycle tracking (`PROCESSED`, `VALIDATED`, `DOWNLOADED`, `IDENTIFIED`).
10. **Model Evaluation & Health**: Audited holdout performance metrics (ROC-AUC 0.9313, Confusion Matrix) and backend service health monitors.

---

## 5. Data Provenance & Attribution
- **Landslides**: Banerjee et al. (2023), *Multi-temporal landslide inventory for southern Sikkim State, India*, Zenodo DOI: `10.5281/zenodo.8169506` (CC-BY-4.0).
- **Elevation**: Copernicus DEM GLO-30 © European Space Agency (ESA), delivered via AWS Open Data.
- **Infrastructure & Roads**: © OpenStreetMap contributors, licensed under the Open Database License (ODbL).
- **Rainfall**: Open-Meteo & India Meteorological Department (IMD) gridded climate archive.
