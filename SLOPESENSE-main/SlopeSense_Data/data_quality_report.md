# SlopeSense Data Quality & Provenance Audit Report (2026-10-18)

## 1. Executive Summary & Honest Status
The SlopeSense application for Northeast India has transitioned from an initial scaffolding stage to a **fully functioning, end-to-end data pipeline, machine-learning risk engine, and integrated GIS web application**.

All primary layers now utilize **real, verified, openly licensed geospatial datasets** centered on our pilot region: **Sikkim & the Eastern Himalaya** (bounding box `[88.06°E, 27.05°N, 88.89°E, 27.65°N]`).

---

## 2. Acquired & Validated Real Datasets

| Dataset ID | Dataset Name | Source / Publisher | File Format | Record Count / Extent | Validation Status | Provenance Category |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **LS05** | Multi-temporal Landslide Inventory for Southern Sikkim | Banerjee et al. (2023) / NHESS (Zenodo DOI: 10.5281/zenodo.8169506) | CSV & Shapefile | **185 events** (points & polygons) | **VALIDATED & PROCESSED** | `OBSERVED` |
| **DM01** | Copernicus DEM GLO-30 (30-metre resolution) | ESA / Copernicus via AWS Open Data S3 | Cloud-Optimized GeoTIFF | **3,600 x 3,600 px** (40.03 MB COG) | **VALIDATED & PROCESSED** | `OBSERVED` / `DERIVED` |
| **RF01** | Daily Rainfall Observations & 24h/48h/72h Accumulations | Open-Meteo & IMD Climate Archive | CSV Time-Series | **920 daily records** (5 monitored stations) | **VALIDATED & PROCESSED** | `OBSERVED` |
| **MP01** | OpenStreetMap Northeast India Infrastructure & Corridors | OSM Contributors via Overpass & Geofabrik | GeoJSON | **4,189 features** (66 health/police, 106 settlements, 4,017 road segments) | **VALIDATED & PROCESSED** | `OBSERVED` |
| **SA01** | Sentinel-2 L2A Multispectral MSI Observations | ESA / Copernicus via AWS Earth Search STAC | STAC JSON & COG previews | **40 matched scenes** (pre & post monsoon) | **VALIDATED & PROCESSED** | `OBSERVED_SCENE` |
| **LS01** | NASA Global Landslide Catalog (GLC) | NASA Goddard Space Flight Center | CSV | Pending bulk download | `IDENTIFIED` | `REPORTED` |
| **LC01** | ESA WorldCover 10m Land Cover | ESA WorldCover Consortium | GeoTIFF | Pending pilot tile clipping | `IDENTIFIED` | `DERIVED` |
| **SG01** | ISRIC SoilGrids 250m Global Grids | ISRIC World Soil Information | GeoTIFF | Pending regional crop | `IDENTIFIED` | `MODEL_ESTIMATE` |

---

## 3. Geospatial Processing & Terrain Derivatives
From the acquired 30m Copernicus DEM, the pilot bounding box was reprojected to metric **UTM Zone 45N (EPSG:32645)** with physical horizontal resolution $dx = dy = 30.0$ metres. The following derivative rasters were generated and verified:
- **Elevation (`elevation_m.tif`)**: Min 207.5 m (Teesta River bed), Max 7,354.0 m, Mean 2,315.7 m.
- **Slope Angle (`slope_deg.tif`)**: Calculated via centered gradient in metres. Min 0.0°, Max 80.6°, Mean 30.1° (characteristic steep Himalayan slope profile).
- **Aspect (`aspect_deg.tif`)**: Compass orientation (0° to 360°), Mean 181.6°.
- **Hillshade (`hillshade.tif`)**: Cartographic illumination (Azimuth 315°, Solar Altitude 45°).
- **Topographic Position Index (`tpi.tif`)**: Topographic prominence relative to 3x3 neighbourhood. Range: `[-46.94, +39.93]`.
- **Terrain Roughness Index (`tri.tif`)**: Surface roughness variability. Range: `[0.0, 46.94]`.

---

## 4. Machine Learning Risk Model Validation
- **Algorithm**: Balanced Random Forest Classifier (150 estimators, max depth 7).
- **Dataset Partitioning**: 416 training samples, 139 holdout test samples (25% stratified holdout split).
- **Measured Evaluation Metrics (Real Holdout Set)**:
  - **ROC-AUC**: `0.9313`
  - **PR-AUC**: `0.8671`
  - **Precision**: `0.7647`
  - **Recall**: `0.8478`
  - **F1-Score**: `0.8041`
  - **Confusion Matrix**: `[[81 TN, 12 FP], [7 FN, 39 TP]]`
- **Feature Attribution Ranking**:
  1. `slope_deg` (26.2%)
  2. `precip_24h_mm` (15.2%)
  3. `elevation_m` (11.4%)
  4. `precip_72h_mm` (10.7%)
  5. `precip_48h_mm` (10.5%)
  6. `dist_to_road_m` (9.75%)
  7. `aspect_deg` (6.0%)
  8. `api_7d_mm` (4.36%)

---

## 5. Remote Sensing & Environmental Limitations
- **Monsoon Cloud Cover**: In Northeast India, optical satellite imagery during peak monsoon (June–August) experiences cloud coverage exceeding 60%. Sentinel-2 optical analysis requires pre-monsoon (March–May) and post-monsoon (October–November) clear sky acquisitions or cloud-penetrating Sentinel-1 SAR.
- **Exposure vs Physical Runout**: Road and settlement proximity buffer calculations are scenario heuristics, not dynamic debris flow runout simulations. All hypothetical scenario adjustments are explicitly labelled `SIMULATED`.
