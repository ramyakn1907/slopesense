import React, { useState, useEffect } from 'react';
import { 
  Sliders, Activity, ArrowRight, AlertTriangle, ShieldCheck, 
  RotateCcw, Compass, CloudRain, Play, Info
} from 'lucide-react';
import { api } from '../api';
import AnimatedCounter from '../components/AnimatedCounter';

export default function DigitalTwinSimulatorView({ selectedSlopeId }) {
  const [slopes, setSlopes] = useState([]);
  const [selectedSlope, setSelectedSlope] = useState(null);
  
  // Simulation sliders
  const [simRain24, setSimRain24] = useState(85);
  const [simRain48, setSimRain48] = useState(160);
  const [simRain72, setSimRain72] = useState(240);
  const [simApi7d, setSimApi7d] = useState(130);
  const [simNotes, setSimNotes] = useState("Extreme cloudburst trigger scenario");

  const [simResult, setSimResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadSlopes() {
      try {
        const res = await api.getSlopes();
        const list = res.slopes || [];
        setSlopes(list);
        if (list.length > 0) {
          const initSlope = selectedSlopeId 
            ? list.find(s => s.slope_id === selectedSlopeId) || list[0]
            : list[0];
          setSelectedSlope(initSlope);
        }
      } catch (e) {
        console.error(e);
      }
    }
    loadSlopes();
  }, [selectedSlopeId]);

  const runSimulation = async () => {
    if (!selectedSlope) return;
    try {
      setLoading(true);
      const res = await api.simulateScenario({
        slope_id: selectedSlope.slope_id,
        sim_precip_24h_mm: simRain24,
        sim_precip_48h_mm: simRain48,
        sim_precip_72h_mm: simRain72,
        sim_api_7d_mm: simApi7d,
        notes: simNotes
      });
      setSimResult(res);
    } catch (e) {
      alert("Simulation failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSlope) runSimulation();
  }, [selectedSlope]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <span className="badge badge-simulated">
            <Sliders size={12} /> Digital Twin Simulator
          </span>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Real-time Geotechnical & Rainfall Response Model</span>
        </div>
        <h1 style={{ fontSize: '1.9rem', color: '#f8fafc', fontWeight: 800 }}>Landslide Digital Twin & Scenario Simulator</h1>
        <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: 4 }}>
          Test hypothetical cloudburst precipitation triggers and inspect real-time hazard tier escalation.
        </p>
      </div>

      {/* Provenance Notice */}
      <div style={{ padding: '14px 18px', borderRadius: '12px', background: 'rgba(217, 70, 239, 0.08)', border: '1px solid rgba(217, 70, 239, 0.25)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <Info size={20} color="#d946ef" style={{ flexShrink: 0 }} />
        <div style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.4 }}>
          <strong style={{ color: '#f0abfc' }}>SIMULATED DATASET PROVENANCE:</strong> All slider-driven model calculations are tagged as <span className="badge badge-simulated" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>SIMULATED</span> to prevent confounding with verified real-time weather observations.
        </div>
      </div>

      {/* Slope Corridor Selector */}
      <div className="glass-panel" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94a3b8' }}>DIGITAL TWIN ASSET:</span>
          <select 
            className="form-select"
            style={{ width: 'auto', minWidth: 300 }}
            value={selectedSlope?.slope_id || ''}
            onChange={(e) => {
              const s = slopes.find(x => x.slope_id === e.target.value);
              if (s) setSelectedSlope(s);
            }}
          >
            {slopes.map(s => (
              <option key={s.slope_id} value={s.slope_id}>
                {s.name} ({s.district}) - {s.slope_deg}° Slope
              </option>
            ))}
          </select>
        </div>

        {selectedSlope && (
          <div style={{ display: 'flex', gap: 16, fontSize: '0.82rem', color: '#94a3b8' }}>
            <span>Slope Angle: <strong style={{ color: '#10b981' }}>{selectedSlope.slope_deg}°</strong></span>
            <span>Elevation: <strong style={{ color: '#06b6d4' }}>{selectedSlope.elevation_m} m</strong></span>
            <span>Baseline Hazard: <strong style={{ color: '#f59e0b' }}>{selectedSlope.risk_score}</strong></span>
          </div>
        )}
      </div>

      {/* Simulation Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.8fr', gap: 24 }}>
        {/* Left: Interactive Rainfall Scenario Controls */}
        <div className="glass-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <h2 style={{ fontSize: '1.15rem', color: '#f8fafc' }}>Hypothetical Rainfall Scenarios</h2>
            <CloudRain size={20} color="#06b6d4" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* 24h Rain */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 6 }}>
                <span style={{ color: '#94a3b8' }}>Simulated 24h Rainfall:</span>
                <strong style={{ color: '#06b6d4', fontSize: '0.95rem' }}>{simRain24} mm</strong>
              </div>
              <input 
                type="range" min="0" max="300" step="5"
                className="slider-control"
                value={simRain24}
                onChange={(e) => setSimRain24(parseInt(e.target.value))}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b', marginTop: 2 }}>
                <span>0 mm (Dry)</span>
                <span>150 mm (Heavy)</span>
                <span>300 mm (Cloudburst)</span>
              </div>
            </div>

            {/* 48h Rain */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 6 }}>
                <span style={{ color: '#94a3b8' }}>Simulated 48h Accumulation:</span>
                <strong style={{ color: '#38bdf8', fontSize: '0.95rem' }}>{simRain48} mm</strong>
              </div>
              <input 
                type="range" min="0" max="450" step="5"
                className="slider-control"
                value={simRain48}
                onChange={(e) => setSimRain48(parseInt(e.target.value))}
              />
            </div>

            {/* 72h Rain */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 6 }}>
                <span style={{ color: '#94a3b8' }}>Simulated 72h Extreme Accumulation:</span>
                <strong style={{ color: '#f59e0b', fontSize: '0.95rem' }}>{simRain72} mm</strong>
              </div>
              <input 
                type="range" min="0" max="600" step="10"
                className="slider-control"
                value={simRain72}
                onChange={(e) => setSimRain72(parseInt(e.target.value))}
              />
            </div>

            {/* API 7d */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 6 }}>
                <span style={{ color: '#94a3b8' }}>7-day Antecedent Saturation (API):</span>
                <strong style={{ color: '#a855f7', fontSize: '0.95rem' }}>{simApi7d} mm</strong>
              </div>
              <input 
                type="range" min="0" max="350" step="5"
                className="slider-control"
                value={simApi7d}
                onChange={(e) => setSimApi7d(parseInt(e.target.value))}
              />
            </div>

            {/* Scenario Preset Buttons */}
            <div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: 8, fontWeight: 600 }}>QUICK SCENARIOS:</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button 
                  className="btn btn-secondary" 
                  style={{ fontSize: '0.75rem', padding: '5px 10px' }}
                  onClick={() => { setSimRain24(15); setSimRain48(30); setSimRain72(45); setSimApi7d(20); }}
                >
                  Light Rain
                </button>
                <button 
                  className="btn btn-secondary" 
                  style={{ fontSize: '0.75rem', padding: '5px 10px' }}
                  onClick={() => { setSimRain24(75); setSimRain48(140); setSimRain72(190); setSimApi7d(95); }}
                >
                  Monsoon Storm
                </button>
                <button 
                  className="btn btn-secondary" 
                  style={{ fontSize: '0.75rem', padding: '5px 10px' }}
                  onClick={() => { setSimRain24(160); setSimRain48(280); setSimRain72(410); setSimApi7d(210); }}
                >
                  Extreme Teesta Cloudburst
                </button>
              </div>
            </div>

            <button 
              className="btn btn-primary" 
              style={{ width: '100%', marginTop: 6 }}
              onClick={runSimulation}
              disabled={loading}
            >
              <Play size={16} /> {loading ? 'Running Scenario Model...' : 'Simulate Hazard Response'}
            </button>
          </div>
        </div>

        {/* Right: Digital Twin Comparison & Dynamic Output */}
        {simResult && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Before-and-After Comparison Card */}
            <div className="glass-panel" style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <div>
                  <h3 style={{ fontSize: '1.15rem', color: '#f8fafc' }}>Scenario Escalation Comparison</h3>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    Asset: {simResult.slope_name} ({simResult.district})
                  </div>
                </div>
                <span className="badge badge-simulated">SIMULATED SCENARIO</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {/* Baseline Normal */}
                <div style={{ padding: 18, borderRadius: 12, background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>BASELINE CONDITIONS</div>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: '#94a3b8', margin: '8px 0' }}>
                    <AnimatedCounter value={Math.round(simResult.baseline.hazard_score * 100)} duration={600} />%
                  </div>
                  <span className={`badge badge-${simResult.baseline.hazard_level.toLowerCase()}`}>
                    {simResult.baseline.hazard_level}
                  </span>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 8 }}>
                    72h Rain: {simResult.baseline.precip_72h_mm} mm
                  </div>
                </div>

                {/* Simulated Scenario */}
                <div style={{ 
                  padding: 18, 
                  borderRadius: 12, 
                  background: simResult.simulated.hazard_level === 'CRITICAL' ? 'rgba(244, 63, 94, 0.1)' : 'rgba(245, 158, 11, 0.1)', 
                  border: simResult.simulated.hazard_level === 'CRITICAL' ? '1px solid rgba(244, 63, 94, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)' 
                }}>
                  <div style={{ fontSize: '0.75rem', color: '#f0abfc', fontWeight: 600 }}>SIMULATED RESPONSE</div>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: simResult.simulated.hazard_level === 'CRITICAL' ? '#fb7185' : '#fbbf24', margin: '8px 0' }}>
                    <AnimatedCounter value={Math.round(simResult.simulated.hazard_score * 100)} duration={800} />%
                  </div>
                  <span className={`badge badge-${simResult.simulated.hazard_level.toLowerCase()}`}>
                    {simResult.simulated.hazard_level}
                  </span>
                  <div style={{ fontSize: '0.75rem', color: '#cbd5e1', marginTop: 8 }}>
                    Delta: <strong style={{ color: '#f43f5e' }}>+{(simResult.simulated.delta_hazard * 100).toFixed(1)}% hazard increase</strong>
                  </div>
                </div>
              </div>

              {/* Dynamic Escalation Banner */}
              {simResult.simulated.escalation_detected && (
                <div style={{ 
                  marginTop: 18, 
                  padding: '12px 16px', 
                  borderRadius: 10, 
                  background: 'rgba(244, 63, 94, 0.12)', 
                  border: '1px solid rgba(244, 63, 94, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12
                }}>
                  <AlertTriangle size={18} color="#f43f5e" />
                  <div style={{ fontSize: '0.84rem', color: '#fb7185' }}>
                    <strong>Warning:</strong> Under this simulated rainfall scenario, the slope hazard tier escalates from {simResult.baseline.hazard_level} to <strong>{simResult.simulated.hazard_level}</strong>!
                  </div>
                </div>
              )}

              {/* Recommendation */}
              <div style={{ marginTop: 18, padding: '14px 16px', borderRadius: 10, background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 600 }}>SIMULATED CONTINGENCY ADVISORY</div>
                <div style={{ fontSize: '0.86rem', color: '#f8fafc', marginTop: 4, lineHeight: 1.4 }}>
                  {simResult.simulated.recommendation}
                </div>
              </div>
            </div>

            {/* Terrain Context Details */}
            <div className="glass-panel" style={{ padding: 20 }}>
              <h4 style={{ fontSize: '0.95rem', color: '#f8fafc', marginBottom: 12 }}>Underlying Terrain Geometry</h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, textAlign: 'center' }}>
                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255, 255, 255, 0.02)' }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Slope Angle</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc' }}>{simResult.terrain_context.slope_deg}°</div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255, 255, 255, 0.02)' }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Elevation</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc' }}>{simResult.terrain_context.elevation_m}m</div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255, 255, 255, 0.02)' }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Settlement</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#a855f7' }}>{simResult.terrain_context.settlement_near}</div>
                </div>
                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255, 255, 255, 0.02)' }}>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Lifeline Road</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#38bdf8' }}>{simResult.terrain_context.nearest_road.substring(0, 16)}...</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
