/**
 * SlopeSense 2.0 API Client: Connects React Frontend to FastAPI Backend (v1 + v2)
 */

const API_BASE = window.location.port === "5173" ? "/api" : "http://127.0.0.1:8000/api";

export function getAuthToken() {
  return localStorage.getItem("slopesense_jwt") || "";
}

export function setAuthToken(token) {
  if (token) localStorage.setItem("slopesense_jwt", token);
  else localStorage.removeItem("slopesense_jwt");
}

export async function fetchJson(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  const token = getAuthToken();
  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
        ...options.headers,
      },
      ...options,
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      let msg = `API Error ${res.status}`;
      try {
        const errJson = await res.json();
        if (errJson.detail) msg = typeof errJson.detail === "string" ? errJson.detail : JSON.stringify(errJson.detail);
      } catch {
        const errText = await res.text();
        if (errText) msg = errText;
      }
      throw new Error(msg);
    }
    return await res.json();
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === "AbortError") {
      throw new Error("Connection to backend timed out. Ensure FastAPI is running on port 8000.");
    }
    throw err;
  }
}

export async function uploadFile(endpoint, formData) {
  const url = `${API_BASE}${endpoint}`;
  const token = getAuthToken();
  const res = await fetch(url, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  if (!res.ok) {
    let msg = `Upload Error ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson.detail) msg = typeof errJson.detail === "string" ? errJson.detail : JSON.stringify(errJson.detail);
    } catch {
      const text = await res.text();
      if (text) msg = text;
    }
    throw new Error(msg);
  }
  return await res.json();
}

export const api = {
  // --- SlopeSense 2.0 Auth ---
  loginV2: (username, password) => fetchJson("/v2/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  getMeV2: () => fetchJson("/v2/auth/me"),

  // --- SlopeSense 2.0 National & Geography ---
  getNationalOverview: () => fetchJson("/v2/national/overview"),
  getNationalRiskMap: ({ min_lat, max_lat, min_lon, max_lon, resolution_m = 7500, state_id = null } = {}) => {
    const p = new URLSearchParams();
    if (min_lat !== undefined) p.append("min_lat", min_lat);
    if (max_lat !== undefined) p.append("max_lat", max_lat);
    if (min_lon !== undefined) p.append("min_lon", min_lon);
    if (max_lon !== undefined) p.append("max_lon", max_lon);
    p.append("resolution_m", resolution_m);
    if (state_id) p.append("state_id", state_id);
    return fetchJson(`/v2/national/risk-map?${p.toString()}`);
  },
  getNationalAlerts: (severity = null, workflow_status = null) => {
    const p = new URLSearchParams();
    if (severity) p.append("severity", severity);
    if (workflow_status) p.append("workflow_status", workflow_status);
    const qs = p.toString();
    return fetchJson(qs ? `/v2/national/alerts?${qs}` : "/v2/national/alerts");
  },
  getNationalDataHealth: () => fetchJson("/v2/national/data-health"),
  getStatesV2: (geo_zone = null, search = null) => {
    const p = new URLSearchParams();
    if (geo_zone) p.append("geo_zone", geo_zone);
    if (search) p.append("search", search);
    const qs = p.toString();
    return fetchJson(qs ? `/v2/states?${qs}` : "/v2/states");
  },
  getStateDetailV2: (id) => fetchJson(`/v2/states/${id}`),
  getDistrictsV2: (state_id = null, search = null) => {
    const p = new URLSearchParams();
    if (state_id) p.append("state_id", state_id);
    if (search) p.append("search", search);
    const qs = p.toString();
    return fetchJson(qs ? `/v2/districts?${qs}` : "/v2/districts");
  },
  getDistrictDetailV2: (id) => fetchJson(`/v2/districts/${id}`),

  // --- SlopeSense 2.0 Live Weather, Rainfall, Forecast & Ingestion ---
  getLiveConditions: (state_id = null, district_id = null, refresh = false) => {
    const p = new URLSearchParams();
    if (state_id) p.append("state_id", state_id);
    if (district_id) p.append("district_id", district_id);
    if (refresh) p.append("refresh", "true");
    return fetchJson(`/v2/live/conditions?${p.toString()}`);
  },
  getLiveStatus: () => fetchJson("/v2/live/status"),
  getLiveTimeline: (district_id = null) => fetchJson(district_id ? `/v2/live/timeline?district_id=${district_id}` : "/v2/live/timeline"),
  getSourcesV2: () => fetchJson("/v2/sources"),
  getIngestionJobs: () => fetchJson("/v2/ingestion/jobs"),
  runIngestion: (source, district_id = null) =>
    fetchJson(district_id ? `/v2/ingestion/run/${source}?district_id=${district_id}` : `/v2/ingestion/run/${source}`, { method: "POST" }),

  // --- SlopeSense 2.0 AI Predictions & Models ---
  predictSusceptibilityV2: (payload) => fetchJson("/v2/predict/susceptibility", { method: "POST", body: JSON.stringify(payload) }),
  predictCurrentRiskV2: (payload) => fetchJson("/v2/predict/current-risk", { method: "POST", body: JSON.stringify(payload) }),
  predictForecastRiskV2: (payload) => fetchJson("/v2/predict/forecast-risk", { method: "POST", body: JSON.stringify(payload) }),
  getPredictionHistoryV2: (locationId) => fetchJson(`/v2/predict/history/${locationId}`),
  getModelsRegistryV2: () => fetchJson("/v2/models/registry"),

  // --- SlopeSense 2.0 Satellite ---
  getSatelliteScenesV2: (state_id = null, max_cloud_pct = null) => {
    const p = new URLSearchParams();
    if (state_id) p.append("state_id", state_id);
    if (max_cloud_pct !== null) p.append("max_cloud_pct", max_cloud_pct);
    const qs = p.toString();
    return fetchJson(qs ? `/v2/satellite/scenes?${qs}` : "/v2/satellite/scenes");
  },
  triggerSatelliteSearchV2: (payload) => fetchJson("/v2/satellite/search", { method: "POST", body: JSON.stringify(payload) }),
  getDeformationV2: (state_id = null) => fetchJson(state_id ? `/v2/satellite/deformation?state_id=${state_id}` : "/v2/satellite/deformation"),

  // --- SlopeSense 2.0 Alerts & Copilot ---
  reviewAlertV2: (alert_id) => fetchJson(`/v2/alerts/${alert_id}/review`, { method: "POST" }),
  issueAlertV2: (alert_id) => fetchJson(`/v2/alerts/${alert_id}/issue`, { method: "POST" }),
  acknowledgeAlertV2: (alert_id) => fetchJson(`/v2/alerts/${alert_id}/acknowledge`, { method: "POST" }),
  escalateAlertV2: (alert_id) => fetchJson(`/v2/alerts/${alert_id}/escalate`, { method: "POST" }),
  resolveAlertV2: (alert_id, resolution_notes) => fetchJson(`/v2/alerts/${alert_id}/resolve`, { method: "POST", body: JSON.stringify({ resolution_notes }) }),
  queryCopilotV2: (query, state_id = null, district_id = null) =>
    fetchJson("/v2/copilot/query", { method: "POST", body: JSON.stringify({ query, state_id, district_id }) }),

  // --- Preserved v1 Endpoints ---
  getHealth: () => fetchJson("/health"),
  getStats: (state = null) => fetchJson(state ? `/system/stats?state=${encodeURIComponent(state)}` : "/system/stats"),
  getStates: () => fetchJson("/states"),
  getDatasets: (state = null) => fetchJson(state ? `/datasets?state=${encodeURIComponent(state)}` : "/datasets"),
  getLandslides: (limit = 200, district = null, state = null) => {
    let q = `/landslides?limit=${limit}`;
    if (district) q += `&district=${encodeURIComponent(district)}`;
    if (state) q += `&state=${encodeURIComponent(state)}`;
    return fetchJson(q);
  },
  getSlopes: (state = null) => fetchJson(state ? `/slopes?state=${encodeURIComponent(state)}` : "/slopes"),
  getInfrastructure: (kind = null, state = null) => {
    const params = new URLSearchParams();
    if (kind) params.append("kind", kind);
    if (state) params.append("state", state);
    const qs = params.toString();
    return fetchJson(qs ? `/infrastructure?${qs}` : "/infrastructure");
  },
  getSettlements: (state = null) => fetchJson(state ? `/settlements?state=${encodeURIComponent(state)}` : "/settlements"),
  getRoads: (limit = 400) => fetchJson(`/roads?limit=${limit}`),
  predictRisk: (payload) => fetchJson("/predict/risk", { method: "POST", body: JSON.stringify(payload) }),
  getModelEvaluation: () => fetchJson("/models/evaluation"),
  simulateScenario: (payload) => fetchJson("/simulator/scenario", { method: "POST", body: JSON.stringify(payload) }),
  getSatelliteMatches: (state = null) => fetchJson(state ? `/satellite/matches?state=${encodeURIComponent(state)}` : "/satellite/matches"),
  getChangeCandidates: () => fetchJson("/satellite/changes"),
  verifyChange: (candidate_id, new_status) => fetchJson("/satellite/verify-change", { method: "POST", body: JSON.stringify({ candidate_id, new_status }) }),
  assessImpact: (payload) => fetchJson("/impact/assess", { method: "POST", body: JSON.stringify(payload) }),
  planRoute: (payload) => fetchJson("/impact/route-planner", { method: "POST", body: JSON.stringify(payload) }),
  getEmergencyCentres: () => fetchJson("/impact/emergency-centres"),
  getAlerts: (severity = null, workflow_status = null, include_resolved = true) => {
    const params = new URLSearchParams();
    if (severity) params.append("severity", severity);
    if (workflow_status) params.append("workflow_status", workflow_status);
    if (include_resolved) params.append("include_resolved", "true");
    const qs = params.toString();
    return fetchJson(qs ? `/alerts?${qs}` : "/alerts");
  },
  draftAlert: (payload) => fetchJson("/alerts/draft", { method: "POST", body: JSON.stringify(payload) }),
  uploadCitizenPhoto: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return uploadFile("/citizen-reports/upload-photo", fd);
  },
  getCitizenReports: (status = null) => fetchJson(status ? `/citizen-reports?status=${status}` : "/citizen-reports"),
  submitCitizenReport: (payload) => fetchJson("/citizen-reports", { method: "POST", body: JSON.stringify(payload) }),
  getInspections: () => fetchJson("/inspections"),
  queryCopilot: (query, context_slope_id = null) => fetchJson("/copilot/query", { method: "POST", body: JSON.stringify({ query, context_slope_id }) }),
};
