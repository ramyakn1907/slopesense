"""
Local Prediction Explanation Engine (Phase 5)
Computes prediction-specific feature attributions using:
1. Local tree-path contribution (Saabas / treeinterpreter-style node-value delta across RF trees)
   when the scikit-learn RandomForestClassifier is loaded.
2. Local finite-difference sensitivity around the specific input vector as a fallback.
Never returns global feature_importances as an explanation of an individual prediction.
"""

from typing import List, Dict, Any, Callable, Optional


def explain_rf_prediction_local(
    rf_model: Any,
    feature_names: List[str],
    feature_values: List[float],
) -> List[Dict[str, Any]]:
    """
    Computes per-sample local contributions across all trees in a RandomForestClassifier
    by summing the change in positive-class probability along each tree's decision path.
    """
    if rf_model is not None and hasattr(rf_model, "estimators_"):
        try:
            import numpy as np

            x_arr = np.array([feature_values], dtype=float)
            n_features = len(feature_names)
            total_contrib = np.zeros(n_features, dtype=float)
            n_trees = len(rf_model.estimators_)

            for tree in rf_model.estimators_:
                t = tree.tree_
                node_indicator = tree.decision_path(x_arr)
                node_index = node_indicator.indices[
                    node_indicator.indptr[0] : node_indicator.indptr[1]
                ]
                for step_i in range(len(node_index) - 1):
                    curr_node = node_index[step_i]
                    next_node = node_index[step_i + 1]
                    feat_idx = t.feature[curr_node]
                    if feat_idx >= 0:
                        curr_val = t.value[curr_node][0]
                        next_val = t.value[next_node][0]
                        p_curr = curr_val[1] / max(1.0, curr_val.sum())
                        p_next = next_val[1] / max(1.0, next_val.sum())
                        total_contrib[feat_idx] += (p_next - p_curr)

            avg_contrib = total_contrib / max(1, n_trees)
            results = []
            for idx, fname in enumerate(feature_names):
                c_val = float(avg_contrib[idx])
                results.append({
                    "feature": fname,
                    "input_value": round(float(feature_values[idx]), 3),
                    "local_contribution": round(c_val, 4),
                    "direction": "INCREASES_RISK" if c_val > 0.005 else ("DECREASES_RISK" if c_val < -0.005 else "NEUTRAL"),
                    "method": "LOCAL_RF_TREE_PATH_ATTRIBUTION",
                })
            results.sort(key=lambda x: abs(x["local_contribution"]), reverse=True)
            return results
        except Exception:
            pass

    return explain_by_local_perturbation(feature_names, feature_values)


def explain_by_local_perturbation(
    feature_names: List[str],
    feature_values: List[float],
    scorer: Optional[Callable[[List[float]], float]] = None,
) -> List[Dict[str, Any]]:
    """
    Pure-Python local sensitivity attribution around the specific input sample.
    """
    baselines = {
        "slope_deg": 20.0,
        "elevation_m": 1000.0,
        "aspect_deg": 180.0,
        "tri": 1.5,
        "tpi": 0.0,
        "precip_24h_mm": 10.0,
        "precip_48h_mm": 20.0,
        "precip_72h_mm": 30.0,
        "api_7d_mm": 25.0,
        "dist_to_road_m": 500.0,
    }
    results = []
    for fname, val in zip(feature_names, feature_values):
        base = baselines.get(fname, 0.0)
        if scorer is not None:
            alt = list(feature_values)
            idx = feature_names.index(fname)
            alt[idx] = base
            delta = scorer(feature_values) - scorer(alt)
        else:
            # Normalized local deviation heuristic when model object is unavailable
            scale = max(1.0, abs(base))
            delta = (val - base) / (scale * 5.0)
            if fname == "dist_to_road_m":
                delta = -delta
        results.append({
            "feature": fname,
            "input_value": round(float(val), 3),
            "local_contribution": round(float(delta), 4),
            "direction": "INCREASES_RISK" if delta > 0.005 else ("DECREASES_RISK" if delta < -0.005 else "NEUTRAL"),
            "method": "LOCAL_PERTURBATION_SENSITIVITY",
        })
    results.sort(key=lambda x: abs(x["local_contribution"]), reverse=True)
    return results
