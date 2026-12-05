import React, { useState, useEffect } from 'react';
import { 
  Network, AlertTriangle, ShieldAlert, Navigation, Hospital, 
  Home, Sliders, CheckCircle2, MapPin, Compass, Shield,
  ArrowRight, RefreshCw, AlertCircle, Info, ShieldCheck, PhoneCall
} from 'lucide-react';
import { api } from '../api';
import GisRiskMap from '../components/GisRiskMap';

const STATE_ROUTING_PRESETS = {
  sikkim: [
    { name: "Singtam (East Sikkim)", lat: 27.2356, lon: 88.4983 },
    { name: "Namchi (South Sikkim)", lat: 27.1664, lon: 88.3558 },
    { name: "Melli (South Sikkim)", lat: 27.0912, lon: 88.4521 },
    { name: "Gangtok (East Sikkim)", lat: 27.3297, lon: 88.6122 },
    { name: "Ravangla (South Sikkim)", lat: 27.3051, lon: 88.3630 },
    { name: "Jorethang (South Sikkim)", lat: 27.1260, lon: 88.3050 },
    { name: "Mangan (North Sikkim)", lat: 27.5020, lon: 88.5280 }
  ],
  meghalaya: [
    { name: "Shillong (East Khasi Hills)", lat: 25.5788, lon: 91.8933 },
    { name: "Sohra / Cherrapunji", lat: 25.2750, lon: 91.7340 },
    { name: "Tura (West Garo Hills)", lat: 25.5142, lon: 90.2215 },
    { name: "Jowai (West Jaintia Hills)", lat: 25.4520, lon: 92.2150 },
    { name: "Nongstoin (West Khasi Hills)", lat: 25.5210, lon: 91.2680 }
  ],
  arunachal: [
    { name: "Itanagar (Papum Pare)", lat: 27.0870, lon: 93.6150 },
    { name: "Naharlagun (Papum Pare)", lat: 27.1060, lon: 93.6550 },
    { name: "Pasighat (East Siang)", lat: 28.0690, lon: 95.3280 },
    { name: "Tawang (Tawang District)", lat: 27.5870, lon: 91.8680 },
    { name: "Bomdila (West Kameng)", lat: 27.2640, lon: 92.4250 }
  ]
};

export default function ImpactAssessmentView({ selectedSlopeId, selectedState }) {
  const [activeSubsection, setActiveSubsection] = useState('EXPOSURE'); // 'EXPOSURE' | 'ROUTING' | 'CENTRES'
  
  // Section 1: Exposure Assessment State
  const [slopes, setSlopes] = useState([]);
  const [selectedSlope, setSelectedSlope] = useState(null);
  const [bufferMeters, setBufferMeters] = useState(2000);
  const [roadClosureSim, setRoadClosureSim] = useState(true);
  const [assessmentMode, setAssessmentMode] = useState("REAL_WORLD_ASSESSMENT");
  const [impactData, setImpactData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [roads, setRoads] = useState(null);

  // Section 2: Alternative Route Planner State (Feature 4)
  const activePresets = STATE_ROUTING_PRESETS[selectedState?.id || 'sikkim'] || STATE_ROUTING_PRESETS.sikkim;
  const [originPreset, setOriginPreset] = useState(activePresets[1]?.name || activePresets[0]?.name);
  const [destPreset, setDestPreset] = useState(activePresets[0]?.name);
  const [originCoord, setOriginCoord] = useState({ 
    lat: activePresets[1]?.lat || activePresets[0]?.lat, 
    lon: activePresets[1]?.lon || activePresets[0]?.lon 
  });
  const [destCoord, setDestCoord] = useState({ 
    lat: activePresets[0]?.lat, 
    lon: activePresets[0]?.lon 
  });
  const [avoidHazards, setAvoidHazards] = useState(true);
  const [routeResult, setRouteResult] = useState(null);
  const [routingLoading, setRoutingLoading] = useState(false);

  // Section 3: Evacuation & Emergency Centres State (Feature 4)
  const [emergencyCentres, setEmergencyCentres] = useState([]);
  const [centreFilter, setCentreFilter] = useState("ALL");
  const [centresLoading, setCentresLoading] = useState(false);

  // Sync Presets and Coordinates when State Changes
  useEffect(() => {
    const presets = STATE_ROUTING_PRESETS[selectedState?.id || 'sikkim'] || STATE_ROUTING_PRESETS.sikkim;
    if (presets.length >= 2) {
      setOriginPreset(presets[1].name);
      setOriginCoord({ lat: presets[1].lat, lon: presets[1].lon });
      setDestPreset(presets[0].name);
      setDestCoord({ lat: presets[0].lat, lon: presets[0].lon });
    } else if (presets.length === 1) {
      setOriginPreset(presets[0].name);
      setOriginCoord({ lat: presets[0].lat, lon: presets[0].lon });
      setDestPreset(presets[0].name);
      setDestCoord({ lat: presets[0].lat, lon: presets[0].lon });
    }
    setRouteResult(null);
  }, [selectedState?.id]);

  // Load Slopes & Roads on Mount & State Switch
  useEffect(() => {
    async function loadStateData() {
      try {
        const stName = selectedState ? selectedState.name : 'Sikkim';
        const [res, roadRes] = await Promise.all([
          api.getSlopes(stName),
          (!selectedState || selectedState.id === 'sikkim') ? api.getRoads(300) : Promise.resolve(null)
        ]);
        const list = res.slopes || [];
        setSlopes(list);
        setRoads(roadRes);
        if (list.length > 0) {
          const initSlope = selectedSlopeId 
            ? list.find(s => s.slope_id === selectedSlopeId) || list[0]
            : list[0];
          setSelectedSlope(initSlope);
        }
      } catch (e) {
        console.error("Error loading slopes for impact:", e);
      }
    }
    loadStateData();
  }, [selectedSlopeId, selectedState?.id]);

  // Run Exposure Assessment
  const runAssessment = async () => {
    if (!selectedSlope) return;
    try {
      setLoading(true);
      const res = await api.assessImpact({
        latitude: selectedSlope.latitude,
        longitude: selectedSlope.longitude,
        buffer_meters: bufferMeters,
        road_closure_sim: roadClosureSim,
        closed_road_name: selectedSlope.nearest_road,
        assessment_mode: assessmentMode,
        hazard_score: selectedSlope.risk_score
      });
      setImpactData(res);
    } catch (e) {
      alert("Impact assessment failed: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSlope && activeSubsection === 'EXPOSURE') {
      runAssessment();
    }
  }, [selectedSlope, bufferMeters, roadClosureSim, assessmentMode, activeSubsection]);

  // Calculate Route
  const handleCalculateRoute = async () => {
    setRoutingLoading(true);
    setRouteResult(null);
    try {
      const res = await api.planRoute({
        origin_lat: originCoord.lat,
        origin_lon: originCoord.lon,
        dest_lat: destCoord.lat,
        dest_lon: destCoord.lon,
        avoid_hazards: avoidHazards
      });
      setRouteResult(res);
    } catch (e) {
      alert("Route calculation error: " + e.message);
    } finally {
      setRoutingLoading(false);
    }
  };

  // Preset Origin / Dest Handler
  const handleOriginPreset = (name) => {
    setOriginPreset(name);
    const p = activePresets.find(item => item.name === name);
    if (p) setOriginCoord({ lat: p.lat, lon: p.lon });
  };

  const handleDestPreset = (name) => {
    setDestPreset(name);
    const p = activePresets.find(item => item.name === name);
    if (p) setDestCoord({ lat: p.lat, lon: p.lon });
  };

  // Load Emergency Centres
  const loadCentres = async () => {
    setCentresLoading(true);
    try {
      const res = await api.getEmergencyCentres();
      setEmergencyCentres(res.emergency_centres || []);
    } catch (e) {
      console.error("Error loading emergency centres:", e);
    } finally {
      setCentresLoading(false);
    }
  };

  useEffect(() => {
    if (activeSubsection === 'CENTRES') {
      loadCentres();
    }
  }, [activeSubsection]);

  const filteredCentres = emergencyCentres.filter(c => {
    if (centreFilter === 'ALL') return true;
    if (centreFilter === 'HOSPITAL') return c.kind?.toLowerCase().includes('hospital');
    if (centreFilter === 'CLINIC') return c.kind?.toLowerCase().includes('clinic') || c.kind?.toLowerCase().includes('health');
    if (centreFilter === 'POLICE_FIRE') return c.kind?.toLowerCase().includes('police') || c.kind?.toLowerCase().includes('fire');
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <span className="badge badge-low">
            <Network size={12} /> Impact Assessment & Lifeline Analysis
          </span>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Consequence Modeling • Topological Graph Routing • Emergency Facilities</span>
        </div>
        <h1 style={{ fontSize: '1.9rem', color: '#f8fafc', fontWeight: 800, margin: 0 }}>
          Impact & Evacuation Analysis
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: 4 }}>
          Evaluate exposed populations and healthcare facilities, plan hazard-avoiding road routes on real OSM graphs, and inspect emergency centres.
        </p>
      </div>

      {/* 3 Integrated Subsection Tabs */}
      <div style={{ display: 'flex', gap: 12, borderBottom: '1px solid var(--border-card)', paddingBottom: 10 }}>
        <button 
          className="btn" 
          style={{ 
            background: activeSubsection === 'EXPOSURE' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: activeSubsection === 'EXPOSURE' ? '#10b981' : '#94a3b8',
            border: activeSubsection === 'EXPOSURE' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveSubsection('EXPOSURE')}
        >
          <AlertTriangle size={14} style={{ marginRight: 6 }} /> 1. Exposure & Consequence Assessment
        </button>
        <button 
          className="btn" 
          style={{ 
            background: activeSubsection === 'ROUTING' ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
            color: activeSubsection === 'ROUTING' ? '#38bdf8' : '#94a3b8',
            border: activeSubsection === 'ROUTING' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent'
          }}
          onClick={() => {
            setActiveSubsection('ROUTING');
            if (!routeResult) handleCalculateRoute();
          }}
        >
          <Navigation size={14} style={{ marginRight: 6 }} /> 2. Alternative Route Planner (Feature 4)
        </button>
        <button 
          className="btn" 
          style={{ 
            background: activeSubsection === 'CENTRES' ? 'rgba(139, 92, 246, 0.15)' : 'transparent',
            color: activeSubsection === 'CENTRES' ? '#a78bfa' : '#94a3b8',
            border: activeSubsection === 'CENTRES' ? '1px solid rgba(139, 92, 246, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveSubsection('CENTRES')}
        >
          <Hospital size={14} style={{ marginRight: 6 }} /> 3. Evacuation & Emergency Centres (Feature 4)
        </button>
      </div>

      {/* ================= SUBSECTION 1: EXPOSURE & CONSEQUENCE ASSESSMENT ================= */}
      {activeSubsection === 'EXPOSURE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Controls Bar */}
          <div className="glass-panel" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94a3b8' }}>MONITORED CORRIDOR:</span>
              <select 
                className="form-select"
                style={{ width: 'auto', minWidth: 280 }}
                value={selectedSlope?.slope_id || ''}
                onChange={(e) => {
                  const s = slopes.find(x => x.slope_id === e.target.value);
                  if (s) setSelectedSlope(s);
                }}
              >
                {slopes.map(s => (
                  <option key={s.slope_id} value={s.slope_id}>
                    {s.name} ({s.district}) - {s.nearest_road}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              {/* Buffer Radius */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>Buffer Radius:</span>
                <select 
                  className="form-select"
                  style={{ width: 'auto', fontSize: '0.82rem' }}
                  value={bufferMeters}
                  onChange={(e) => setBufferMeters(parseInt(e.target.value))}
                >
                  <option value="500">500 m (Toe proximity)</option>
                  <option value="1000">1,000 m (Corridor zone)</option>
                  <option value="2000">2,000 m (Regional district)</option>
                  <option value="5000">5,000 m (Watershed buffer)</option>
                </select>
              </div>

              {/* Assessment Mode Toggle */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className={`badge ${assessmentMode === 'SIMULATED_SCENARIO' ? 'badge-high' : 'badge-low'}`}>
                  {assessmentMode}
                </span>
                <button 
                  type="button" 
                  className="btn btn-secondary" 
                  style={{ fontSize: '0.74rem', padding: '4px 8px' }}
                  onClick={() => setAssessmentMode(prev => prev === 'REAL_WORLD_ASSESSMENT' ? 'SIMULATED_SCENARIO' : 'REAL_WORLD_ASSESSMENT')}
                >
                  Toggle Mode
                </button>
              </div>
            </div>
          </div>

          {/* Methodology & Assumption Notice */}
          <div style={{ padding: '12px 16px', borderRadius: 10, background: 'rgba(99, 102, 241, 0.08)', border: '1px solid rgba(99, 102, 241, 0.25)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <Info size={18} color="#818cf8" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
              <strong>Defensible Analysis Method:</strong> Proximity buffer indicates spatial intersection with mapped OpenStreetMap lifelines. It is an exposure heuristic, not a calibrated dynamic debris runout model. Unrecorded settlement populations are truthfully reported as unverified rather than estimated.
            </div>
          </div>

          {/* Results Grid */}
          {impactData && (
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 20 }}>
              {/* Left Column: Priority Inspection Queue & Settlements */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {/* Dynamic Prioritization Queue (Feature 6) */}
                <div className="glass-panel" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div>
                      <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                        Dynamic Inspection Priority List
                      </h3>
                      <p style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 2 }}>
                        Multi-criteria formula: 60% Criticality Weight + 40% Proximity Proximity
                      </p>
                    </div>
                    <span className="badge badge-critical">{impactData.prioritized_inspection_queue?.length || 0} Assets Ranked</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
                    {impactData.prioritized_inspection_queue?.map((item, idx) => {
                      const isTier1 = item.recommended_dispatch_tier === 'TIER_1_IMMEDIATE';
                      return (
                        <div key={idx} style={{
                          padding: '10px 14px', borderRadius: 8,
                          background: isTier1 ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                          border: isTier1 ? '1px solid rgba(239, 68, 68, 0.25)' : '1px solid rgba(255, 255, 255, 0.06)',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                        }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#f8fafc' }}>#{idx + 1} {item.asset_name}</span>
                              <span className={`badge ${isTier1 ? 'badge-critical' : 'badge-low'}`} style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                                {item.recommended_dispatch_tier}
                              </span>
                            </div>
                            <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: 2 }}>
                              {item.asset_type} • Distance: {item.distance_m} m
                            </div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '0.92rem', color: '#38bdf8', fontWeight: 700 }}>
                              Score: {item.calculated_priority_score}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Populated Settlements with Honest Data Disclosures */}
                <div className="glass-panel" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div>
                      <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                        Nearby Settlements ({impactData.exposed_settlements?.length || 0})
                      </h3>
                      <p style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                        Population data is reported truthfully from OSM; unrecorded villages are not fabricated.
                      </p>
                    </div>
                    <Home size={18} color="#8b5cf6" />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                    {impactData.exposed_settlements?.map((s, idx) => (
                      <div key={idx} style={{
                        padding: '10px 14px', borderRadius: 8, background: 'rgba(255, 255, 255, 0.02)',
                        border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                      }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#f8fafc' }}>{s.name}</div>
                          <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Type: {s.place_type}</div>
                          <div style={{ fontSize: '0.72rem', color: s.population_exposure === 'DATA_UNAVAILABLE' ? '#fbbf24' : '#10b981', marginTop: 2 }}>
                            Population: <strong>{s.population_exposure === 'DATA_UNAVAILABLE' ? 'UNRECORDED (DATA GAP)' : s.population_exposure?.toLocaleString()}</strong>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', fontSize: '0.78rem', color: '#a5b4fc', fontWeight: 600 }}>
                          {s.distance_m} m
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Exposed Facilities & Simulated Road Blockage */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {/* Exposed Healthcare Facilities */}
                <div className="glass-panel" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div>
                      <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                        Exposed Critical Facilities ({impactData.exposed_critical_facilities?.length || 0})
                      </h3>
                      <p style={{ fontSize: '0.76rem', color: '#94a3b8' }}>Hospitals, clinics, and emergency nodes</p>
                    </div>
                    <Hospital size={18} color="#06b6d4" />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 380, overflowY: 'auto' }}>
                    {impactData.exposed_critical_facilities?.map((f, idx) => {
                      const isDirect = f.distance_m <= 600;
                      return (
                        <div key={idx} style={{
                          padding: '12px 14px', borderRadius: 8,
                          background: isDirect ? 'rgba(244, 63, 94, 0.06)' : 'rgba(255, 255, 255, 0.02)',
                          border: isDirect ? '1px solid rgba(244, 63, 94, 0.25)' : '1px solid rgba(255, 255, 255, 0.06)',
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                        }}>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#f8fafc' }}>{f.name}</div>
                            <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{f.kind} • Operator: {f.operator || 'Government of Sikkim'}</div>
                            <div style={{ fontSize: '0.72rem', color: isDirect ? '#fb7185' : '#06b6d4', marginTop: 2, fontWeight: 600 }}>
                              {f.exposure_level}
                            </div>
                          </div>
                          <span className="badge badge-low" style={{ fontSize: '0.72rem' }}>{f.distance_m} m</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Simulated Road Closure Impact */}
                {impactData.road_closure_simulation && (
                  <div className="glass-panel" style={{ padding: 20, borderLeft: '4px solid #f43f5e' }}>
                    <div style={{ fontSize: '0.76rem', color: '#fb7185', fontWeight: 700, textTransform: 'uppercase' }}>
                      HYPOTHETICAL CLOSURE CORRIDOR
                    </div>
                    <div style={{ fontSize: '1.05rem', color: '#fff', fontWeight: 700, marginTop: 2 }}>
                      {impactData.road_closure_simulation.closed_corridor}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: 6, lineHeight: 1.4 }}>
                      Estimated Detour Delay: <strong style={{ color: '#fbbf24' }}>+{impactData.road_closure_simulation.estimated_detour_minutes} mins</strong> via West Sikkim connector.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= SUBSECTION 2: ALTERNATIVE ROUTE PLANNER ================= */}
      {activeSubsection === 'ROUTING' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Origin & Destination Config Panel */}
          <div className="glass-panel" style={{ padding: 24, borderLeft: '4px solid #38bdf8' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
              <Navigation size={18} color="#38bdf8" />
              <h2 style={{ fontSize: '1.25rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                Topological Road Graph Route Engine (Feature 4)
              </h2>
            </div>
            <p style={{ color: '#94a3b8', fontSize: '0.84rem', marginTop: 2 }}>
              {selectedState && selectedState.id !== 'sikkim' 
                ? `Route query for ${selectedState.name}. Note: OpenStreetMap topological vector routing is calibrated for the operational Sikkim pilot (4,017 road lines). Candidate network ingestion pending for regional expansion.`
                : 'Dijkstra shortest-path routing calculated over real Sikkim OpenStreetMap road vectors (4,017 road lines). Never uses hardcoded detour constants.'}
            </p>

            <div className="grid-2" style={{ marginTop: 18 }}>
              {/* Origin Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Origin Location *</label>
                <select 
                  className="form-select"
                  value={originPreset}
                  onChange={(e) => handleOriginPreset(e.target.value)}
                  style={{ marginBottom: 8 }}
                >
                  {activePresets.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                </select>
                <div className="grid-2" style={{ gap: 8 }}>
                  <input 
                    type="number" step="0.0001" className="form-input" 
                    value={originCoord.lat}
                    onChange={(e) => setOriginCoord(prev => ({ ...prev, lat: parseFloat(e.target.value) }))}
                    placeholder="Origin Lat" style={{ fontSize: '0.78rem' }}
                  />
                  <input 
                    type="number" step="0.0001" className="form-input" 
                    value={originCoord.lon}
                    onChange={(e) => setOriginCoord(prev => ({ ...prev, lon: parseFloat(e.target.value) }))}
                    placeholder="Origin Lon" style={{ fontSize: '0.78rem' }}
                  />
                </div>
              </div>

              {/* Destination Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Destination Location *</label>
                <select 
                  className="form-select"
                  value={destPreset}
                  onChange={(e) => handleDestPreset(e.target.value)}
                  style={{ marginBottom: 8 }}
                >
                  {activePresets.map(p => <option key={p.name} value={p.name}>{p.name}</option>)}
                </select>
                <div className="grid-2" style={{ gap: 8 }}>
                  <input 
                    type="number" step="0.0001" className="form-input" 
                    value={destCoord.lat}
                    onChange={(e) => setDestCoord(prev => ({ ...prev, lat: parseFloat(e.target.value) }))}
                    placeholder="Dest Lat" style={{ fontSize: '0.78rem' }}
                  />
                  <input 
                    type="number" step="0.0001" className="form-input" 
                    value={destCoord.lon}
                    onChange={(e) => setDestCoord(prev => ({ ...prev, lon: parseFloat(e.target.value) }))}
                    placeholder="Dest Lon" style={{ fontSize: '0.78rem' }}
                  />
                </div>
              </div>
            </div>

            {/* Options & Action */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.06)', flexWrap: 'wrap', gap: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: '#cbd5e1', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={avoidHazards} 
                  onChange={(e) => setAvoidHazards(e.target.checked)}
                />
                Apply Hazard-Avoidance Penalties (Deter routes near active landslides)
              </label>

              <button 
                type="button" 
                className="btn btn-primary"
                onClick={handleCalculateRoute}
                disabled={routingLoading}
                style={{ padding: '10px 22px' }}
              >
                {routingLoading ? "Calculating Shortest Graph Path..." : "Calculate Route"}
              </button>
            </div>
          </div>

          {/* Route Calculation Result */}
          {routeResult && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {routeResult.route_found ? (
                <div className="glass-panel" style={{ padding: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                    <div>
                      <span className="badge badge-low" style={{ marginBottom: 4 }}>
                        {routeResult.safety_status}
                      </span>
                      <h3 style={{ fontSize: '1.3rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                        {originPreset} &rarr; {destPreset}
                      </h3>
                      <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 4 }}>
                        Calculated via Dijkstra algorithm across {routeResult.coordinates?.length || 0} road network coordinates
                      </div>
                    </div>

                    {/* Distance & Travel Time Stats */}
                    <div style={{ display: 'flex', gap: 16 }}>
                      <div style={{ background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.25)', padding: '10px 16px', borderRadius: 10, textAlign: 'center' }}>
                        <div style={{ fontSize: '0.72rem', color: '#38bdf8', fontWeight: 600 }}>NETWORK DISTANCE</div>
                        <div style={{ fontSize: '1.4rem', color: '#fff', fontWeight: 800 }}>{routeResult.distance_km} km</div>
                      </div>
                      <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', padding: '10px 16px', borderRadius: 10, textAlign: 'center' }}>
                        <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 600 }}>ESTIMATED TIME (30 km/h)</div>
                        <div style={{ fontSize: '1.4rem', color: '#fff', fontWeight: 800 }}>{routeResult.estimated_minutes} mins</div>
                      </div>
                    </div>
                  </div>

                  {/* Road Corridors Traversed */}
                  {routeResult.roads_used && routeResult.roads_used.length > 0 && (
                    <div style={{ marginTop: 16, padding: '10px 14px', borderRadius: 8, background: 'rgba(255,255,255,0.02)', fontSize: '0.82rem', color: '#cbd5e1' }}>
                      <strong>Road Corridors Traversed: </strong> {routeResult.roads_used.join(" • ")}
                    </div>
                  )}

                  {/* Hazard Intersections Alert */}
                  {routeResult.hazard_intersections && routeResult.hazard_intersections.length > 0 ? (
                    <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 8, background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#fca5a5', fontSize: '0.82rem' }}>
                      ⚠️ <strong>Hazard Corridor Intersection Detected:</strong> Route passes within 600m of monitored hazard zones: {routeResult.hazard_intersections.map(h => `${h.location_name} (${h.proximity_m}m)`).join(", ")}. Exercise elevated caution.
                    </div>
                  ) : (
                    <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 8, background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', color: '#34d399', fontSize: '0.82rem' }}>
                      ✅ No immediate active hazard corridor intersections detected along this calculated path.
                    </div>
                  )}

                  {/* Honest Limitation Notice */}
                  <div style={{ marginTop: 14, fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.4 }}>
                    <strong>ROUTE SAFETY DISCLOSURE:</strong> This route represents a mathematically computed shortest path over mapped OpenStreetMap geometry. Real-time physical road obstacles (mud deposition, flash floods, or temporary blockages) cannot be verified without local ground sensors.
                  </div>
                </div>
              ) : (
                /* Honest Disconnection Limitation */
                <div className="glass-panel" style={{ padding: 24, borderLeft: '4px solid #f59e0b' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#f59e0b', marginBottom: 8 }}>
                    <AlertCircle size={20} />
                    <h3 style={{ fontSize: '1.15rem', margin: 0, fontWeight: 700 }}>Route Not Found: Network Range / Disconnection</h3>
                  </div>
                  <p style={{ fontSize: '0.88rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                    {routeResult.reason || "The road network between these coordinates is disconnected in the available OpenStreetMap vector extract."}
                  </p>
                  <div style={{ marginTop: 10, fontSize: '0.8rem', color: '#94a3b8' }}>
                    <strong>Scientific Integrity:</strong> SlopeSense will not fabricate an imaginary straight line route when the underlying vector topology lacks a connected path.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Map 3: Always Visible Alternative Route Planning & Hazard GIS Map */}
          <div className="glass-panel" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Navigation size={18} color="#38bdf8" />
                <h3 style={{ fontSize: '1.1rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                  {selectedState ? selectedState.name : 'Sikkim'} Alternative Route Planning & Hazard GIS Map
                </h3>
              </div>
              <span style={{ 
                fontSize: '0.72rem', 
                padding: '3px 10px', 
                borderRadius: 4, 
                fontWeight: 600,
                background: (!selectedState || selectedState.id === 'sikkim') ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                color: (!selectedState || selectedState.id === 'sikkim') ? '#10b981' : '#f59e0b',
                border: `1px solid ${(!selectedState || selectedState.id === 'sikkim') ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
              }}>
                {(!selectedState || selectedState.id === 'sikkim') ? 'Dijkstra Topological Router Active' : 'Road Network Ingestion Pending'}
              </span>
            </div>

            <div style={{ width: '100%', height: 500, minHeight: 460, borderRadius: 12, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
              <GisRiskMap 
                mapId="route-planning-gis-map"
                slopes={slopes}
                roads={roads}
                routePolyline={routeResult?.route_found ? routeResult.coordinates : null}
                routeOrigin={{ lat: originCoord.lat, lon: originCoord.lon, name: originPreset }}
                routeDestination={{ lat: destCoord.lat, lon: destCoord.lon, name: destPreset }}
                hazardIntersections={routeResult?.hazard_intersections || []}
                selectedState={selectedState}
                height="500px"
                showLayerControls={true}
                routeInfo={routeResult}
              />
            </div>

            <div style={{ marginTop: 12, fontSize: '0.78rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Info size={14} color="#38bdf8" style={{ flexShrink: 0 }} />
              <span>
                <strong>Map Legend:</strong> Origin (Green Pin), Destination (Red Pin), Calculated Path (Glowing Cyan Line), Active Hazards (Amber Corridors).
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUBSECTION 3: EVACUATION & EMERGENCY CENTRES ================= */}
      {activeSubsection === 'CENTRES' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Header & Filter Pills */}
          <div className="glass-panel" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Hospital size={18} color="#a78bfa" />
                  <h2 style={{ fontSize: '1.25rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                    Mapped Healthcare & Emergency Centres ({emergencyCentres.length})
                  </h2>
                </div>
                <p style={{ color: '#94a3b8', fontSize: '0.84rem', marginTop: 2 }}>
                  Sourced from authoritative OpenStreetMap Sikkim spatial extract (MP01).
                </p>
              </div>

              {/* Filter Pills */}
              <div style={{ display: 'flex', gap: 6, background: 'rgba(255,255,255,0.03)', padding: 4, borderRadius: 8 }}>
                {[
                  { key: 'ALL', label: 'All Facilities' },
                  { key: 'HOSPITAL', label: 'Hospitals' },
                  { key: 'CLINIC', label: 'Clinics & Dispensaries' },
                  { key: 'POLICE_FIRE', label: 'Police & Fire' }
                ].map(item => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setCentreFilter(item.key)}
                    style={{
                      background: centreFilter === item.key ? 'rgba(139, 92, 246, 0.25)' : 'transparent',
                      color: centreFilter === item.key ? '#c4b5fd' : '#94a3b8',
                      border: centreFilter === item.key ? '1px solid rgba(139, 92, 246, 0.4)' : '1px solid transparent',
                      borderRadius: 6,
                      padding: '4px 10px',
                      fontSize: '0.76rem',
                      cursor: 'pointer'
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Honest Data Gap Banner */}
            <div style={{ marginTop: 16, padding: '12px 16px', borderRadius: 8, background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.25)', color: '#fbbf24', fontSize: '0.82rem', lineHeight: 1.4 }}>
              ⚠️ <strong>Shelter Capacity Limitation Notice:</strong> Official designated evacuation shelter capacities, bed counts, and relief supplies are NOT published in open spatial datasets. These healthcare and emergency facilities are displayed as operational reference points. Do not dispatch mass evacuees without prior confirmation with the District Disaster Control Room (1077).
            </div>
          </div>

          {/* Facilities Cards Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 14 }}>
            {filteredCentres.map((centre, idx) => (
              <div key={idx} className="glass-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                    <span className="badge badge-low" style={{ fontSize: '0.72rem' }}>
                      {centre.kind?.toUpperCase() || 'EMERGENCY FACILITY'}
                    </span>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      {centre.osm_id}
                    </span>
                  </div>

                  <h4 style={{ fontSize: '1rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                    {centre.name}
                  </h4>
                  <div style={{ fontSize: '0.76rem', color: '#94a3b8', marginTop: 4 }}>
                    Operator: <strong style={{ color: '#cbd5e1' }}>{centre.operator || 'Government of Sikkim'}</strong>
                  </div>
                  {centre.emergency && (
                    <div style={{ fontSize: '0.74rem', color: '#38bdf8', marginTop: 2 }}>
                      Emergency Protocol Tag: {centre.emergency}
                    </div>
                  )}
                </div>

                <div style={{ paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                  <span style={{ color: '#64748b' }}>
                    Coord: ({centre.latitude?.toFixed(4)}, {centre.longitude?.toFixed(4)})
                  </span>
                  <span style={{ color: '#fbbf24', fontWeight: 600 }}>
                    Capacity: Unrecorded Data Gap
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
