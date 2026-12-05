"""
Static Terrain Susceptibility Engine S(x) (Phase 5)
Computes static geomorphological susceptibility index [0, 1] from terrain derivatives
(slope, elevation, aspect, curvature/TRI/TPI, drainage/road proximity) and regional
geological zone metadata. Clearly distinguishes uncalibrated baseline susceptibility index
from regionally calibrated landslide probability.
"""

import math
from typing import Dict, Any, Optional


REGIONAL_SUSCEPTIBILITY_PARAMS = {
    "HIMALAYAN": {"slope_midpoint": 32.0, "relief_factor": 1.08, "calibrated_in": ["sikkim"]},
    "NORTHEAST": {"slope_midpoint": 30.0, "relief_factor": 1.05, "calibrated_in": []},
    "WESTERN_GHATS": {"slope_midpoint": 26.0, "relief_factor": 1.04, "calibrated_in": []},
    "EASTERN_GHATS": {"slope_midpoint": 28.0, "relief_factor": 0.98, "calibrated_in": []},
}


def compute_static_susceptibility(
    slope_deg: float,
    elevation_m: float,
    tri: float = 2.5,
    tpi: float = 0.0,
    dist_to_road_m: float = 200.0,
    geo_zone: str = "HIMALAYAN",
) -> Dict[str, Any]:
    params = REGIONAL_SUSCEPTIBILITY_PARAMS.get(
        geo_zone.upper(),
        {"slope_midpoint": 32.0, "relief_factor": 0.95, "calibrated_in": []},
    )

    # Sigmoid response on slope angle centered on regional midpoint
    slope_term = 1.0 / (1.0 + math.exp(-0.16 * (slope_deg - params["slope_midpoint"])))
    roughness_term = min(1.0, max(0.0, tri / 8.0))
    road_cut_term = math.exp(-max(0.0, dist_to_road_m) / 250.0)
    relief_term = min(1.0, max(0.0, (elevation_m - 200.0) / 3500.0))

    raw_index = (
        0.52 * slope_term
        + 0.20 * roughness_term
        + 0.18 * road_cut_term
        + 0.10 * relief_term
    ) * params["relief_factor"]
    index = round(max(0.0, min(1.0, raw_index)), 4)

    tier = "HIGH" if index >= 0.65 else ("MODERATE" if index >= 0.40 else "LOW")
    return {
        "static_susceptibility_index": index,
        "susceptibility_tier": tier,
        "geo_zone": geo_zone.upper(),
        "is_calibrated_probability": False,
        "note": "Static geomorphological susceptibility index [0-1] derived from terrain morphology; not a time-dependent failure probability.",
    }
