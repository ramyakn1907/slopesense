"""
SlopeSense 2.0 Prediction & Model Registry Endpoints (/api/v2/predict/*, /api/v2/models/*)
"""

import json
import datetime
from typing import Optional, List
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from database.connection import get_sqlite_connection
from intelligence.susceptibility_engine import compute_static_susceptibility
from intelligence.dynamic_risk_engine import predict_dynamic_risk
from models.model_registry import list_registered_models, seed_model_registry

router = APIRouter(tags=["AI/ML Predictions v2"])


class SusceptibilityRequest(BaseModel):
    location_id: str = "custom_point"
    state_id: str = "sikkim"
    geo_zone: str = "HIMALAYAN"
    slope_deg: float = Field(..., ge=0, le=90)
    elevation_m: float = Field(..., ge=-50, le=9000)
    tri: float = Field(2.5, ge=0)
    tpi: float = 0.0
    dist_to_road_m: float = Field(200.0, ge=0)


class DynamicRiskRequest(BaseModel):
    location_id: str = "custom_point"
    state_id: str = "sikkim"
    district_id: Optional[str] = None
    geo_zone: str = "HIMALAYAN"
    slope_deg: float = Field(..., ge=0, le=90)
    elevation_m: float = Field(..., ge=-50, le=9000)
    aspect_deg: float = Field(180.0, ge=0, le=360)
    tri: float = Field(2.5, ge=0)
    tpi: float = 0.0
    precip_24h_mm: float = Field(0.0, ge=0)
    precip_48h_mm: float = Field(0.0, ge=0)
    precip_72h_mm: float = Field(0.0, ge=0)
    api_7d_mm: float = Field(25.0, ge=0)
    dist_to_road_m: float = Field(200.0, ge=0)
    observation_timestamp: Optional[str] = None
    data_quality: str = "available"


class ForecastRiskRequest(DynamicRiskRequest):
    horizon_hours: int = Field(24, pattern="^(24|48|72)$") if False else 24
    forecast_precip_mm: float = Field(..., ge=0)
    forecast_timestamp: Optional[str] = None


@router.post("/api/v2/predict/susceptibility")
def predict_susceptibility(req: SusceptibilityRequest):
    res = compute_static_susceptibility(
        slope_deg=req.slope_deg,
        elevation_m=req.elevation_m,
        tri=req.tri,
        tpi=req.tpi,
        dist_to_road_m=req.dist_to_road_m,
        geo_zone=req.geo_zone,
    )
    return {
        "location_id": req.location_id,
        "state_id": req.state_id,
        "assessment_type": "susceptibility",
        **res,
    }


@router.post("/api/v2/predict/current-risk")
def predict_current_risk(req: DynamicRiskRequest):
    obs_ts = req.observation_timestamp or datetime.datetime.now(datetime.timezone.utc).isoformat()
    return predict_dynamic_risk(
        location_id=req.location_id,
        state_id=req.state_id,
        district_id=req.district_id,
        geo_zone=req.geo_zone,
        assessment_type="current",
        prediction_horizon="current",
        slope_deg=req.slope_deg,
        elevation_m=req.elevation_m,
        aspect_deg=req.aspect_deg,
        tri=req.tri,
        tpi=req.tpi,
        precip_24h_mm=req.precip_24h_mm,
        precip_48h_mm=req.precip_48h_mm,
        precip_72h_mm=req.precip_72h_mm,
        api_7d_mm=req.api_7d_mm,
        dist_to_road_m=req.dist_to_road_m,
        observation_timestamp=obs_ts,
        data_quality=req.data_quality,
        source_references=["Copernicus DEM GLO-30", "Live/Provided Rainfall", "SlopeSense-RF-v2.0-SpatialBlock"],
    )


@router.post("/api/v2/predict/forecast-risk")
def predict_forecast_risk(req: ForecastRiskRequest):
    if req.horizon_hours not in (24, 48, 72):
        raise HTTPException(status_code=422, detail="horizon_hours must be 24, 48, or 72.")
    fc_ts = req.forecast_timestamp or (
        datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=req.horizon_hours)
    ).isoformat()

    p24 = req.precip_24h_mm + (req.forecast_precip_mm if req.horizon_hours == 24 else req.forecast_precip_mm * 0.4)
    p48 = req.precip_48h_mm + (req.forecast_precip_mm if req.horizon_hours <= 48 else req.forecast_precip_mm * 0.7)
    p72 = req.precip_72h_mm + req.forecast_precip_mm

    return predict_dynamic_risk(
        location_id=req.location_id,
        state_id=req.state_id,
        district_id=req.district_id,
        geo_zone=req.geo_zone,
        assessment_type="forecast",
        prediction_horizon=f"{req.horizon_hours}h",
        slope_deg=req.slope_deg,
        elevation_m=req.elevation_m,
        aspect_deg=req.aspect_deg,
        tri=req.tri,
        tpi=req.tpi,
        precip_24h_mm=p24,
        precip_48h_mm=p48,
        precip_72h_mm=p72,
        api_7d_mm=req.api_7d_mm,
        dist_to_road_m=req.dist_to_road_m,
        observation_timestamp=req.observation_timestamp,
        forecast_timestamp=fc_ts,
        data_quality=req.data_quality,
        source_references=["Copernicus DEM GLO-30", "Weather Forecast Horizon", "SlopeSense-RF-v2.0-SpatialBlock"],
    )


@router.get("/api/v2/predict/history/{location_id}")
def get_prediction_history(location_id: str, limit: int = 25):
    conn = get_sqlite_connection()
    rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM risk_assessments WHERE location_id = ? ORDER BY created_at DESC LIMIT ?;",
            (location_id, limit),
        ).fetchall()
    ]
    conn.close()
    for r in rows:
        try:
            r["contributing_factors"] = json.loads(r["contributing_factors"] or "[]")
            r["source_references"] = json.loads(r["source_references"] or "[]")
        except Exception:
            pass
    return {"location_id": location_id, "count": len(rows), "assessments": rows}


@router.get("/api/v2/predict/explanation/{assessment_id}")
def get_prediction_explanation(assessment_id: str):
    conn = get_sqlite_connection()
    row = conn.execute(
        "SELECT * FROM risk_assessments WHERE assessment_id = ?;", (assessment_id,)
    ).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail=f"Assessment '{assessment_id}' not found.")
    d = dict(row)
    d["contributing_factors"] = json.loads(d.get("contributing_factors") or "[]")
    d["source_references"] = json.loads(d.get("source_references") or "[]")
    return d


@router.get("/api/v2/models/registry")
def get_models_registry():
    seed_model_registry()
    models = list_registered_models()
    return {"count": len(models), "models": models}


@router.get("/api/v2/models/metrics")
def get_models_metrics():
    seed_model_registry()
    models = list_registered_models()
    return {
        "models": models,
        "honest_disclosure": "Only SlopeSense-RF-v2.0-SpatialBlock has completed Spatial Block CV (Sikkim pilot). Regional models for NE, Western Ghats, and Eastern Ghats are explicitly marked pending.",
    }
