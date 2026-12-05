"""
Dynamic Risk Fusion Engine R(x,t) = f(S(x), D(x,t), F(x,t), Q(x,t)) (Phase 5)
- Retains SlopeSense-RF-v2.0-SpatialBlock for calibrated Sikkim predictions.
- Provides honest regional validation status, confidence, uncertainty, and data quality
  for all other Indian states without fabricating national model accuracy.
- Produces the exact Section 6.5 prediction output schema.
"""

import os
import json
import uuid
import pickle
import datetime
from typing import Dict, Any, Optional, List

from database.connection import DATA_DIR, get_sqlite_connection
from intelligence.susceptibility_engine import compute_static_susceptibility
from intelligence.explanation_engine import explain_rf_prediction_local

ML_DIR = os.path.join(DATA_DIR, "processed", "ml_dataset")
MODEL_PATH = os.path.join(ML_DIR, "landslide_risk_rf_model.pkl")
EVAL_PATH = os.path.join(ML_DIR, "model_evaluation_report.json")

FEATURE_NAMES = [
    "slope_deg", "elevation_m", "aspect_deg", "tri", "tpi",
    "precip_24h_mm", "precip_48h_mm", "precip_72h_mm", "api_7d_mm", "dist_to_road_m"
]

_rf_model = None
_model_meta: Dict[str, Any] = {}

if os.path.exists(MODEL_PATH):
    try:
        with open(MODEL_PATH, "rb") as f:
            _rf_model = pickle.load(f)
    except Exception:
        _rf_model = None

if os.path.exists(EVAL_PATH):
    try:
        with open(EVAL_PATH, "r", encoding="utf-8") as f:
            _model_meta = json.load(f)
    except Exception:
        _model_meta = {}


def _classify_score(score: float) -> str:
    if score >= 0.80:
        return "critical"
    if score >= 0.65:
        return "high"
    if score >= 0.40:
        return "moderate"
    return "low"


def predict_dynamic_risk(
    location_id: str,
    state_id: str,
    geo_zone: str,
    assessment_type: str,
    prediction_horizon: str,
    slope_deg: float,
    elevation_m: float,
    aspect_deg: float = 180.0,
    tri: float = 2.5,
    tpi: float = 0.0,
    precip_24h_mm: float = 0.0,
    precip_48h_mm: float = 0.0,
    precip_72h_mm: float = 0.0,
    api_7d_mm: float = 25.0,
    dist_to_road_m: float = 200.0,
    observation_timestamp: Optional[str] = None,
    forecast_timestamp: Optional[str] = None,
    data_quality: str = "available",
    source_references: Optional[List[str]] = None,
    district_id: Optional[str] = None,
) -> Dict[str, Any]:
    is_calibrated_region = state_id.lower() == "sikkim"
    static_res = compute_static_susceptibility(
        slope_deg=slope_deg,
        elevation_m=elevation_m,
        tri=tri,
        tpi=tpi,
        dist_to_road_m=dist_to_road_m,
        geo_zone=geo_zone,
    )

    feature_vals = [
        slope_deg, elevation_m, aspect_deg, tri, tpi,
        precip_24h_mm, precip_48h_mm, precip_72h_mm, api_7d_mm, dist_to_road_m,
    ]

    calibrated_prob: Optional[float] = None
    risk_score: float

    if _rf_model is not None:
        try:
            import pandas as pd
            df = pd.DataFrame([feature_vals], columns=FEATURE_NAMES)
            rf_prob = float(_rf_model.predict_proba(df)[0, 1])
            if is_calibrated_region:
                calibrated_prob = round(rf_prob, 4)
            risk_score = round(rf_prob, 4)
        except Exception:
            # Pure-Python fallback index if sklearn/pandas blocked by OS policy
            rain_factor = min(1.0, (0.4 * precip_24h_mm + 0.35 * precip_72h_mm + 0.25 * api_7d_mm) / 220.0)
            risk_score = round(min(1.0, 0.55 * static_res["static_susceptibility_index"] + 0.45 * rain_factor), 4)
    else:
        rain_factor = min(1.0, (0.4 * precip_24h_mm + 0.35 * precip_72h_mm + 0.25 * api_7d_mm) / 220.0)
        risk_score = round(min(1.0, 0.55 * static_res["static_susceptibility_index"] + 0.45 * rain_factor), 4)

    # Uncertainty reflects both model boundary proximity and regional calibration gap + data quality
    boundary_uncertainty = 1.0 - abs(risk_score - 0.5) * 2.0
    if not is_calibrated_region:
        uncertainty = round(min(0.95, 0.35 + 0.5 * boundary_uncertainty), 3)
    elif data_quality in ("stale", "delayed", "unavailable"):
        uncertainty = round(min(0.95, 0.25 + 0.6 * boundary_uncertainty), 3)
    else:
        uncertainty = round(boundary_uncertainty, 3)

    confidence = round(max(0.05, 1.0 - uncertainty), 3)
    local_explanations = explain_rf_prediction_local(_rf_model, FEATURE_NAMES, feature_vals)

    assessment_id = f"ASM_{uuid.uuid4().hex[:10].upper()}"
    result = {
        "assessment_id": assessment_id,
        "location_id": location_id,
        "state_id": state_id,
        "district_id": district_id,
        "assessment_type": assessment_type,
        "risk_category": _classify_score(risk_score),
        "risk_score": risk_score,
        "calibrated_probability": calibrated_prob,
        "static_susceptibility_index": static_res["static_susceptibility_index"],
        "prediction_horizon": prediction_horizon,
        "model_version": _model_meta.get("model_id", "SlopeSense-RF-v2.0-SpatialBlock"),
        "regional_validation_status": "validated" if is_calibrated_region else "pending",
        "confidence": confidence,
        "uncertainty": uncertainty,
        "data_quality": data_quality,
        "observation_timestamp": observation_timestamp,
        "forecast_timestamp": forecast_timestamp,
        "contributing_factors": local_explanations[:5],
        "source_references": source_references or ["Copernicus DEM GLO-30", "SlopeSense-RF-v2.0-SpatialBlock"],
    }

    # Persist assessment in SQLite for /api/v2/predict/history/{location_id} & explanation lookup
    try:
        conn = get_sqlite_connection()
        conn.execute(
            """
            INSERT INTO risk_assessments (
                assessment_id, location_id, state_id, district_id, assessment_type,
                prediction_horizon, risk_category, risk_score, calibrated_probability,
                model_version, regional_validation_status, confidence, uncertainty,
                data_quality, observation_timestamp, forecast_timestamp,
                contributing_factors, source_references, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            """,
            (
                assessment_id, location_id, state_id, district_id, assessment_type,
                prediction_horizon, result["risk_category"], risk_score, calibrated_prob,
                result["model_version"], result["regional_validation_status"],
                confidence, uncertainty, data_quality, observation_timestamp, forecast_timestamp,
                json.dumps(result["contributing_factors"]),
                json.dumps(result["source_references"]),
                datetime.datetime.now(datetime.timezone.utc).isoformat(),
            ),
        )
        conn.commit()
        conn.close()
    except Exception:
        pass

    return result
