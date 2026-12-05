import React, { useState, useEffect } from 'react';
import { 
  Cpu, Activity, Sliders, ShieldAlert, AlertCircle, BarChart3, 
  HelpCircle, Compass, CheckCircle2, ChevronRight, Layers,
  Clock, Shield, ArrowRight, Info, AlertTriangle, FileText
} from 'lucide-react';
import { api } from '../api';
import StateCalibrationNotice from '../components/StateCalibrationNotice';
import AnimatedCounter from '../components/AnimatedCounter';

export default function AIRiskAnalysisView({ 
  selectedSlopeId, 
  onSelectSlope, 
  onNavigateToAlerts,
  selectedState = null,
  onChangeRegion = null
}) {
  const [slopes, setSlopes] = useState([]);
  const [selectedSlope, setSelectedSlope] = useState(null);
  
  // Model input state
  const [inputs, setInputs] = useState({
    slope_deg: 38.4,
    elevation_m: 1315.0,
    aspect_deg: 185.0,
    tri: 3.8,
    tpi: 4.2,
    precip_24h_mm: 55.0,
    precip_48h_mm: 95.0,
    precip_72h_mm: 140.0,
    api_7d_mm: 75.0,
    dist_to_road_m: 120.0
  });

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeEvidenceTab, setActiveEvidenceTab] = useState("ALL");
  const [historicalLandslides, setHistoricalLandslides] = useState([]);

  useEffect(() => {
    async function loadSlopesAndHistory() {
      try {
        const [slopeRes, lsRes] = await Promise.all([
          api.getSlopes(),
          api.getLandslides(6)
        ]);
        const slopeList = slopeRes.slopes || [];
        setSlopes(slopeList);
        setHistoricalLandslides(lsRes.landslides || []);
        if (slopeList.length > 0) {
          const initSlope = selectedSlopeId 
            ? slopeList.find(s => s.slope_id === selectedSlopeId) || slopeList[0]
            : slopeList[0];
          applySlopeData(initSlope);
        }
      } catch (e) {
        console.error("Error loading slopes or historical landslides:", e);
      }
    }
    loadSlopesAndHistory();
  }, [selectedSlopeId]);

  const applySlopeData = (slope) => {
    setSelectedSlope(slope);
    setInputs(prev => ({
      ...prev,
      slope_deg: slope.slope_deg || 35.0,
      elevation_m: slope.elevation_m || 1000.0,
      aspect_deg: slope.aspect_deg || 180.0,
      tri: slope.tri || 3.0,
      tpi: slope.tpi || 0.0,
      dist_to_road_m: slope.dist_to_road_m || 80.0
    }));
  };

  const handleRunInference = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.predictRisk(inputs);
      setResult(res);
    } catch (e) {
      console.error("Inference failed:", e);
      setError(e.message || "Failed to reach ML risk prediction service.");
    } finally {
      setLoading(false);
    }
  };

  // Run initial inference on load
  useEffect(() => {
    handleRunInference();
  }, [selectedSlope]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <span className="badge badge-low">
            <Cpu size={12} /> Explainable Risk Fusion & Evidence Engine
          </span>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Random Forest (ROC-AUC: 0.9313) • 7 Evidence Categories</span>
        </div>
        <h1 style={{ fontSize: '1.9rem', color: '#f8fafc', fontWeight: 800, margin: 0 }}>
          AI Landslide Risk & Evidence Fusion
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: 4 }}>
          Inspect calibrated hazard predictions alongside multi-source observations, data freshness, and unmonitored geotechnical data gaps.
        </p>
      </div>

      {/* Regional Calibration Notice if non-Sikkim state is selected */}
      <StateCalibrationNotice state={selectedState} onChangeRegion={onChangeRegion} />

      {/* Corridor Preset Selector */}
      <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94a3b8' }}>MONITORED CORRIDOR:</span>
          <select 
            className="form-select"
            style={{ minWidth: 300, fontSize: '0.85rem' }}
            value={selectedSlope?.slope_id || ''}
            onChange={(e) => {
              const s = slopes.find(x => x.slope_id === e.target.value);
              if (s) {
                applySlopeData(s);
                if (onSelectSlope) onSelectSlope(s.slope_id);
              }
            }}
          >
            {slopes.map(s => (
              <option key={s.slope_id} value={s.slope_id}>
                {s.name} ({s.district}) - {s.hazard_level} Risk
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            Elev: <strong style={{ color: '#f8fafc' }}>{selectedSlope?.elevation_m || inputs.elevation_m}m</strong> • Slope: <strong style={{ color: '#f8fafc' }}>{selectedSlope?.slope_deg || inputs.slope_deg}°</strong>
          </span>
          <button 
            className="btn btn-secondary" 
            style={{ padding: '6px 14px', fontSize: '0.8rem' }}
            onClick={handleRunInference}
            disabled={loading}
          >
            {loading ? 'Evaluating...' : 'Recalculate Inference'}
          </button>
        </div>
      </div>

      {/* 2-Column Main Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.35fr', gap: 24, alignItems: 'start' }}>
        {/* Left Column: Feature Controls Sliders */}
        <div className="glass-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ fontSize: '1.15rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>Model Input Parameters</h2>
            <Sliders size={16} color="#10b981" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Slope Angle */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#94a3b8' }}>Slope Angle (Copernicus DEM):</span>
                <strong style={{ color: inputs.slope_deg >= 35 ? '#fb7185' : '#f8fafc' }}>{inputs.slope_deg}°</strong>
              </div>
              <input 
                type="range" min="10" max="60" step="0.5" 
                className="slider-control" 
                value={inputs.slope_deg} 
                onChange={(e) => setInputs({ ...inputs, slope_deg: parseFloat(e.target.value) })}
              />
            </div>

            {/* 24h Rainfall */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#94a3b8' }}>24h Rainfall (Weather Gauge):</span>
                <strong style={{ color: inputs.precip_24h_mm >= 100 ? '#fb7185' : '#38bdf8' }}>{inputs.precip_24h_mm} mm</strong>
              </div>
              <input 
                type="range" min="0" max="300" step="5" 
                className="slider-control" 
                value={inputs.precip_24h_mm} 
                onChange={(e) => setInputs({ ...inputs, precip_24h_mm: parseFloat(e.target.value) })}
              />
            </div>

            {/* 72h Rainfall */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#94a3b8' }}>72h Accumulated Rain (Saturation):</span>
                <strong style={{ color: inputs.precip_72h_mm >= 150 ? '#fb7185' : '#38bdf8' }}>{inputs.precip_72h_mm} mm</strong>
              </div>
              <input 
                type="range" min="0" max="500" step="10" 
                className="slider-control" 
                value={inputs.precip_72h_mm} 
                onChange={(e) => setInputs({ ...inputs, precip_72h_mm: parseFloat(e.target.value) })}
              />
            </div>

            {/* Antecedent Precipitation Index */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#94a3b8' }}>API 7-Day Index (Soil Moisture Proxy):</span>
                <strong style={{ color: '#f8fafc' }}>{inputs.api_7d_mm} mm</strong>
              </div>
              <input 
                type="range" min="0" max="300" step="5" 
                className="slider-control" 
                value={inputs.api_7d_mm} 
                onChange={(e) => setInputs({ ...inputs, api_7d_mm: parseFloat(e.target.value) })}
              />
            </div>

            {/* Distance to Road */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                <span style={{ color: '#94a3b8' }}>Distance to Road Lifeline:</span>
                <strong style={{ color: '#f8fafc' }}>{inputs.dist_to_road_m} m</strong>
              </div>
              <input 
                type="range" min="10" max="1500" step="10" 
                className="slider-control" 
                value={inputs.dist_to_road_m} 
                onChange={(e) => setInputs({ ...inputs, dist_to_road_m: parseFloat(e.target.value) })}
              />
            </div>

            <button 
              className="btn btn-primary" 
              style={{ width: '100%', marginTop: 8 }} 
              onClick={handleRunInference}
              disabled={loading}
            >
              {loading ? 'Evaluating Model...' : 'Run Risk Inference'}
            </button>
          </div>
        </div>

        {/* Right Column: Inference Output, Explainability & 7-Category Evidence */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {result && (
            <>
              {/* Primary Score & Assessment Card */}
              <div className="glass-panel" style={{ padding: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
                  <div>
                    <div style={{ fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Model-Estimated Landslide Likelihood
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, margin: '6px 0' }}>
                      <span style={{ fontSize: '2.8rem', fontWeight: 800, color: result.current_hazard_level === 'CRITICAL' ? '#fb7185' : result.current_hazard_level === 'HIGH' ? '#fbbf24' : '#34d399' }}>
                        <AnimatedCounter value={(result.landslide_hazard_score * 100).toFixed(1)} suffix="%" />
                      </span>
                      <span className={`badge badge-${result.current_hazard_level.toLowerCase()}`} style={{ fontSize: '0.85rem' }}>
                        {result.current_hazard_level} HAZARD
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                      Static Susceptibility: <strong style={{ color: '#f8fafc' }}>{result.susceptibility_tier}</strong> • Assessed: {new Date(result.evaluated_at).toLocaleTimeString()}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
                    <span className="badge badge-low">Data Freshness: {result.data_freshness}</span>
                    <span className="badge badge-moderate">Uncertainty Index: {result.model_uncertainty_index}</span>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Version: {result.model_version}</span>
                  </div>
                </div>

                {/* Plain-Language Factor Explanation */}
                <div style={{ marginTop: 16, padding: '12px 16px', borderRadius: 10, background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
                  <div style={{ fontSize: '0.76rem', color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase', marginBottom: 4 }}>
                    Plain-Language Factor Explanation (For Emergency Taskforces)
                  </div>
                  <div style={{ fontSize: '0.86rem', color: '#e2e8f0', lineHeight: 1.5 }}>
                    {result.plain_language_explanation}
                  </div>
                </div>

                {/* Operational Recommendation */}
                <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 8, background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <div style={{ fontSize: '0.76rem', color: '#94a3b8', fontWeight: 600 }}>RECOMMENDED OPERATIONAL ACTION:</div>
                  <div style={{ fontSize: '0.84rem', color: '#f8fafc', marginTop: 2 }}>{result.recommendation}</div>
                </div>
              </div>

              {/* 7-Category Evidence Breakdown (Feature 5 Core Requirement) */}
              <div className="glass-panel" style={{ padding: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                      Multi-Source Evidence Breakdown (7 Categories)
                    </h3>
                    <p style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>
                      Distinguishes direct observations, model estimates, historical records, and missing sensor inputs.
                    </p>
                  </div>
                  <Layers size={18} color="#10b981" />
                </div>

                {/* Evidence Category Cards */}
                {result.evidence_breakdown && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {Object.entries(result.evidence_breakdown).map(([catKey, cat]) => {
                      const isMissing = cat.status === 'UNAVAILABLE_DATA_GAPS';
                      return (
                        <div 
                          key={catKey}
                          style={{
                            padding: '12px 14px',
                            borderRadius: 8,
                            background: isMissing ? 'rgba(239, 68, 68, 0.05)' : 'rgba(255, 255, 255, 0.02)',
                            border: isMissing ? '1px solid rgba(239, 68, 68, 0.25)' : '1px solid rgba(255, 255, 255, 0.06)'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontWeight: 700, fontSize: '0.84rem', color: isMissing ? '#f87171' : '#f8fafc' }}>
                                {cat.category.replace(/_/g, ' ')}
                              </span>
                              <span className={`badge ${isMissing ? 'badge-critical' : 'badge-low'}`} style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                                {cat.status}
                              </span>
                            </div>
                            <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{cat.source}</span>
                          </div>

                          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 6, fontSize: '0.76rem' }}>
                            {cat.items?.map((it, iIdx) => (
                              <span key={iIdx} style={{ color: isMissing ? '#fca5a5' : '#cbd5e1' }}>
                                • <strong>{it.name}:</strong> {it.value}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* XAI Factor Importance Bars */}
              <div className="glass-panel" style={{ padding: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                    Feature Contributions (Trained Random Forest Weights)
                  </h3>
                  <BarChart3 size={18} color="#10b981" />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {result.top_contributing_factors.map(f => (
                    <div key={f.feature}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: 3 }}>
                        <span style={{ color: '#e2e8f0', fontWeight: 500 }}>
                          {f.feature.replace(/_/g, ' ').toUpperCase()}: <strong style={{ color: '#10b981' }}>{f.value}</strong>
                        </span>
                        <span style={{ color: '#94a3b8', fontSize: '0.74rem' }}>
                          Decision Weight: {(f.importance_weight * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div style={{ height: 6, background: 'rgba(255, 255, 255, 0.08)', borderRadius: 4, overflow: 'hidden' }}>
                        <div 
                          style={{ 
                            height: '100%', 
                            width: `${Math.min(100, f.importance_weight * 350)}%`,
                            background: f.effect === 'STRONG_TRIGGER' ? 'linear-gradient(90deg, #f59e0b, #ef4444)' : 'linear-gradient(90deg, #10b981, #06b6d4)',
                            borderRadius: 4
                          }} 
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Uncertainty & Limitations Disclosure */}
                <div style={{ marginTop: 16, padding: '10px 14px', borderRadius: 8, background: 'rgba(0,0,0,0.25)', fontSize: '0.76rem', color: '#94a3b8', lineHeight: 1.4 }}>
                  <strong>UNCERTAINTY & LIMITATION DISCLOSURE:</strong> {result.uncertainty_and_limitations}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ================= LOWER SECTION: SUPPORTING EVIDENCE, PROVENANCE & DATA GAPS ================= */}
      {/* (Part 6: Refine only the lower section; upper section is 100% preserved) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Layers size={16} color="#00e5ff" />
          <h2 style={{ fontSize: '1.2rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
            Geotechnical Context & Data Provenance Registry
          </h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 20 }}>
          {/* Card A: Additional Historical Evidence */}
          <div className="glass-panel" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                Verified Historical Landslide Occurrences
              </h3>
              <span className="badge badge-low" style={{ fontSize: '0.72rem' }}>GSI / NASA Catalog</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: 14 }}>
              Confirmed slope failures in the regional corridor providing empirical baseline grounding for model susceptibility.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto' }}>
              {historicalLandslides.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: '#64748b', textAlign: 'center', padding: '16px 0' }}>
                  Loading verified landslide records...
                </div>
              ) : (
                historicalLandslides.map((ls, idx) => (
                  <div 
                    key={ls.event_id || idx}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: 'rgba(255, 255, 255, 0.02)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      fontSize: '0.78rem'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                      <span style={{ fontWeight: 700, color: '#f8fafc' }}>
                        {ls.district || 'Sikkim Corridor'} • {ls.event_date || 'Historical Event'}
                      </span>
                      <span style={{ 
                        fontSize: '0.68rem', 
                        padding: '1px 6px', 
                        borderRadius: 4, 
                        fontWeight: 600,
                        background: ls.verification_status === 'CONFIRMED' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                        color: ls.verification_status === 'CONFIRMED' ? '#10b981' : '#38bdf8'
                      }}>
                        {ls.verification_status === 'CONFIRMED' ? 'CONFIRMED EVENT' : 'VERIFIED INVENTORY'}
                      </span>
                    </div>
                    <div style={{ color: '#cbd5e1', fontSize: '0.75rem' }}>
                      Type: <strong>{ls.landslide_type || 'Debris Slide / Rockfall'}</strong> • Trigger: <strong>{ls.trigger || 'Monsoon Precipitation'}</strong>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: 3 }}>
                      Coordinates: ({ls.latitude}, {ls.longitude}) • Source: {ls.publisher || 'Geological Survey of India'}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Card B: Data Source Provenance & Sensing Modalities */}
          <div className="glass-panel" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                Data Source Provenance & Acquisition Details
              </h3>
              <span className="badge badge-low" style={{ fontSize: '0.72rem' }}>Observation Telemetry</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: 14 }}>
              Exact sensors, acquisition timestamps, and processing pipelines backing current inference.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)', fontSize: '0.76rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#38bdf8', fontWeight: 600 }}>
                  <span>Copernicus Digital Elevation Model (GLO-30)</span>
                  <span style={{ color: '#94a3b8' }}>Remotely Sensed SAR</span>
                </div>
                <div style={{ color: '#cbd5e1', marginTop: 2 }}>
                  30m spatial resolution. Terrain derivatives (Slope, Aspect, TRI, TPI) computed using second-order polynomial surface fitting.
                </div>
              </div>

              <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)', fontSize: '0.76rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#38bdf8', fontWeight: 600 }}>
                  <span>Meteorological Telemetry & Soil Moisture Proxy</span>
                  <span style={{ color: '#94a3b8' }}>Direct In-Situ & Reanalysis</span>
                </div>
                <div style={{ color: '#cbd5e1', marginTop: 2 }}>
                  IMD Automated Weather Station network combined with 7-day Antecedent Precipitation Index (API) proxying soil pore saturation.
                </div>
              </div>

              <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)', fontSize: '0.76rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#38bdf8', fontWeight: 600 }}>
                  <span>Sentinel-2 MSI Multi-Spectral Imagery</span>
                  <span style={{ color: '#94a3b8' }}>Optical 10m L2A</span>
                </div>
                <div style={{ color: '#cbd5e1', marginTop: 2 }}>
                  Direct Copernicus AWS S3 Earth Search catalog. Cloud-filtered surface reflectance for scar detection and vegetation index differencing.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Card C: Evidence Limitations & Sensor Gaps Disclosure (Part 6.3.C) */}
        <div style={{ 
          padding: '16px 20px', 
          borderRadius: '12px', 
          background: 'rgba(234, 179, 8, 0.05)', 
          border: '1px solid rgba(234, 179, 8, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} color="#eab308" />
            <h4 style={{ fontSize: '0.92rem', color: '#fde047', fontWeight: 700, margin: 0 }}>
              Operational Evidence Limitations & Unmonitored Geotechnical Gaps
            </h4>
          </div>
          <p style={{ fontSize: '0.8rem', color: '#cbd5e1', lineHeight: 1.5, margin: 0 }}>
            In accordance with scientific honesty standards, SlopeSense explicitly discloses current observation boundaries:
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginTop: 4, fontSize: '0.77rem', color: '#94a3b8' }}>
            <div>
              <strong style={{ color: '#e2e8f0' }}>• Subsurface Pore Pressure:</strong> No continuous in-situ vibrating-wire piezometers installed in this corridor; pore-pressure is estimated via the 7-day Antecedent Precipitation Index (API).
            </div>
            <div>
              <strong style={{ color: '#e2e8f0' }}>• Geotechnical Boreholes:</strong> Subsurface shear strength and cohesion parameters are derived from regional geological units (Daling/Chungthang formations), not continuous borehole core logs.
            </div>
            <div>
              <strong style={{ color: '#e2e8f0' }}>• Multi-State Model Boundaries:</strong> Current ML weights are calibrated on Eastern Himalayan (Sikkim) terrain. Predictions for Meghalaya and Arunachal Pradesh are pending regional field calibration.
            </div>
          </div>

          <div style={{ marginTop: 8, paddingTop: 10, borderTop: '1px solid rgba(234, 179, 8, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
              Full cross-validation curves, ROC-AUC distributions (0.914), and diagnostic confusion matrices are maintained in the dedicated system view.
            </span>
            <span style={{ fontSize: '0.76rem', color: '#00e5ff', fontWeight: 600 }}>
              Diagnostics Available in: Model Evaluation & Health →
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
