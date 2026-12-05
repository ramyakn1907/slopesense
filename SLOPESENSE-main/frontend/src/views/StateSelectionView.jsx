import React, { useState, useEffect } from 'react';
import { 
  VISIBLE_STATES, getStateById 
} from '../data/statesConfig';
import RegionalCoverageMap from '../components/RegionalCoverageMap';
import { 
  Compass, MapPin, CheckCircle2, AlertCircle, ArrowLeft, 
  ArrowRight, ShieldCheck, Database, Cpu, ChevronRight,
  Filter, Search, Info, Mountain, Wind, Layers
} from 'lucide-react';

export default function StateSelectionView({ 
  selectedStateId, 
  onSelectState, 
  onBackToLanding, 
  onContinueToDashboard 
}) {
  const [hoveredStateId, setHoveredStateId] = useState(null);
  const [filterType, setFilterType] = useState('ALL'); // 'ALL', 'OPERATIONAL', 'CALIBRATION'
  const [searchQuery, setSearchQuery] = useState('');
  const [liveStateMetrics, setLiveStateMetrics] = useState({});

  useEffect(() => {
    fetch('/api/states')
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data && data.states) {
          const map = {};
          data.states.forEach(s => {
            map[s.id] = s.metrics;
          });
          setLiveStateMetrics(map);
        }
      })
      .catch(() => {});
  }, []);

  const activeState = getStateById(selectedStateId);

  // Part 5.3: Filter only the 3 target states (Sikkim, Meghalaya, Arunachal Pradesh) with live DB counts
  const filteredStates = VISIBLE_STATES.map(st => {
    const live = liveStateMetrics[st.id];
    if (!live) return st;
    return {
      ...st,
      readinessChecklist: st.readinessChecklist?.map(chk => {
        if (chk.dimension.includes("Landslide") && live.landslides_count !== undefined) {
          return { ...chk, label: `${live.landslides_count} Verified Events` };
        }
        if (chk.dimension.includes("Infrastructure") && live.critical_facilities_count !== undefined) {
          return { ...chk, label: `${live.critical_facilities_count} Facilities & ${live.settlements_count} Towns` };
        }
        if (chk.dimension.includes("Satellite") && live.satellite_scenes_count !== undefined) {
          return { ...chk, label: `${live.satellite_scenes_count} Matched S2 Scenes` };
        }
        return chk;
      })
    };
  }).filter(st => {
    const matchesSearch = st.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          st.capital.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (filterType === 'OPERATIONAL') return st.readinessStatus === 'OPERATIONAL';
    if (filterType === 'CALIBRATION') return st.readinessStatus === 'CALIBRATION_PENDING';
    return true;
  });

  return (
    <div className="state-selection-viewport">
      {/* Top bar */}
      <header className="state-select-header">
        <button 
          className="back-nav-btn"
          onClick={onBackToLanding}
          title="Return to Landing Page"
        >
          <ArrowLeft size={16} />
          <span>Back to Overview</span>
        </button>

        <div className="state-select-header-title">
          <div className="badge-micro">REGIONAL COVERAGE REGISTRY</div>
          <div className="brand-micro">SLOPESENSE NORTHEAST</div>
        </div>

        {selectedStateId && (
          <button 
            className="continue-dash-btn"
            onClick={() => onContinueToDashboard(selectedStateId)}
          >
            <span>Proceed to {activeState.name}</span>
            <ArrowRight size={16} />
          </button>
        )}
      </header>

      {/* Main Container */}
      <main className="state-select-container">
        {/* Hero section */}
        <div className="state-select-intro">
          <div className="select-badge">
            <Compass size={14} style={{ color: '#00e5ff' }} />
            <span>TARGET NORTHEAST SECTOR: SIKKIM • MEGHALAYA • ARUNACHAL PRADESH</span>
          </div>
          <h1 className="state-select-heading">Regional Coverage Registry</h1>
          <p className="state-select-subtitle">
            Explore active geotechnical data coverage and verified machine learning intelligence across target Northeastern Indian states.
            SlopeSense delivers operational forecasts where telemetry is validated, and explicitly indicates where model calibration is pending.
          </p>

          {/* Search and Filters */}
          <div className="state-select-toolbar">
            <div className="state-search-box">
              <Search size={16} className="search-icon" />
              <input 
                type="text"
                placeholder="Search target state or capital (e.g., Sikkim, Shillong, Itanagar)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="state-search-input"
              />
            </div>

            <div className="state-filter-tabs">
              <button 
                className={`filter-tab ${filterType === 'ALL' ? 'active' : ''}`}
                onClick={() => setFilterType('ALL')}
              >
                Target States (3)
              </button>
              <button 
                className={`filter-tab ${filterType === 'OPERATIONAL' ? 'active' : ''}`}
                onClick={() => setFilterType('OPERATIONAL')}
              >
                Operational Pilot (1)
              </button>
              <button 
                className={`filter-tab ${filterType === 'CALIBRATION' ? 'active' : ''}`}
                onClick={() => setFilterType('CALIBRATION')}
              >
                Calibration Pending (2)
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Overview Map & States Layout */}
        <div className="state-select-grid-layout">
          {/* Left Column: Genuine Administrative Boundaries Interactive Leaflet Map (Part 5.2) */}
          <div className="ne-map-card">
            <div className="ne-map-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Mountain size={16} color="#00e5ff" />
                <span style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-main)' }}>
                  Interactive Regional Boundary Map
                </span>
              </div>
              <span className="ne-map-tag">DataMeet Administrative Map</span>
            </div>

            {/* Genuine Leaflet Map Container */}
            <div style={{ width: '100%', height: 520, minHeight: 460, borderRadius: 8, overflow: 'hidden' }}>
              <RegionalCoverageMap 
                selectedStateId={selectedStateId} 
                onSelectState={onSelectState}
                hoveredStateId={hoveredStateId}
              />
            </div>

            <div className="ne-map-caption">
              <Info size={14} style={{ flexShrink: 0, marginTop: 1, color: '#00e5ff' }} />
              <span>
                <strong>Official Administrative Boundaries:</strong> Rendered from verified DataMeet Open Spatial Data (CC BY 4.0)
                covering Sikkim, Meghalaya, and Arunachal Pradesh. Click any state or card to focus and synchronize intelligence.
              </span>
            </div>

            {/* Quick State Summary Preview */}
            <div className="state-quick-preview">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Active Focus
                </span>
                <span 
                  className="status-pill"
                  style={{ 
                    background: activeState.statusBadge.bg, 
                    color: activeState.statusBadge.color,
                    borderColor: activeState.statusBadge.border,
                    fontSize: '0.72rem'
                  }}
                >
                  {activeState.statusBadge.label}
                </span>
              </div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: 4 }}>
                {activeState.name}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', marginBottom: 12 }}>
                Capital: <strong>{activeState.capital}</strong> • Area: {activeState.areaKm2} km²
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 16 }}>
                {activeState.description}
              </div>

              <button 
                className="select-active-btn"
                onClick={() => onContinueToDashboard(activeState.id)}
              >
                <span>Launch {activeState.name} Intelligence</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Right Column: State Selection Cards (Part 5.3 & 5.4) */}
          <div className="state-cards-grid">
            {filteredStates.map(st => {
              const isSelected = selectedStateId === st.id;
              const isOperational = st.readinessStatus === 'OPERATIONAL';

              return (
                <div 
                  key={st.id}
                  className={`state-selection-card ${isSelected ? 'state-card-active' : ''}`}
                  onClick={() => onSelectState(st.id)}
                  onMouseEnter={() => setHoveredStateId(st.id)}
                  onMouseLeave={() => setHoveredStateId(null)}
                  id={`state-card-${st.id}`}
                >
                  {/* Card Header */}
                  <div className="card-top-row">
                    <div>
                      <div className="state-card-name">{st.name}</div>
                      <div className="state-card-sub">Capital: {st.capital} • Area: {st.areaKm2} km²</div>
                    </div>
                    <span 
                      className="state-card-status"
                      style={{ 
                        background: st.statusBadge.bg, 
                        color: st.statusBadge.color,
                        borderColor: st.statusBadge.border 
                      }}
                    >
                      {st.statusBadge.label}
                    </span>
                  </div>

                  {/* Terrain & Monsoon Profile */}
                  <div className="state-profile-row">
                    <div className="profile-chip">
                      <Mountain size={12} color="#00e5ff" />
                      <span>{st.terrainProfile.split('(')[0]}</span>
                    </div>
                    <div className="profile-chip">
                      <Wind size={12} color="#f59e0b" />
                      <span>{st.annualRainfall.split('(')[0]}</span>
                    </div>
                  </div>

                  {/* Honest 6-Point Data-Readiness Checklist (Part 5.4) */}
                  <div style={{ 
                    marginTop: 14, 
                    padding: '12px 14px', 
                    borderRadius: 8, 
                    background: 'rgba(255, 255, 255, 0.02)', 
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}>
                    <div style={{ fontSize: '0.72rem', color: '#00e5ff', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      Data & Model Readiness Audit (6 Dimensions)
                    </div>

                    {st.readinessChecklist?.map((chk, cIdx) => {
                      const isGood = chk.status === 'VALIDATED_OPERATIONAL';
                      return (
                        <div key={cIdx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', fontSize: '0.75rem', gap: 8 }}>
                          <span style={{ color: '#94a3b8', minWidth: 125, fontWeight: 500 }}>
                            {chk.dimension}:
                          </span>
                          <div style={{ textAlign: 'right' }}>
                            <span style={{ 
                              color: isGood ? '#10b981' : '#f59e0b', 
                              fontWeight: 600,
                              display: 'inline-block'
                            }}>
                              {chk.label}
                            </span>
                            <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: 1, maxWidth: 260 }}>
                              {chk.detail}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Calibration Pending Warning Banner for Non-Sikkim States */}
                  {!isOperational && (
                    <div style={{ 
                      marginTop: 10, 
                      padding: '8px 12px', 
                      borderRadius: 6, 
                      background: 'rgba(245, 158, 11, 0.08)', 
                      border: '1px solid rgba(245, 158, 11, 0.25)',
                      fontSize: '0.74rem',
                      color: '#fde047',
                      lineHeight: 1.4
                    }}>
                      ⚠️ <strong>Model Calibration Notice:</strong> Sikkim-calibrated ML weights are NOT applied to {st.name}. Operational risk predictions require local geomorphological training.
                    </div>
                  )}

                  {/* Selection Button */}
                  <div className="card-action-wrap" style={{ marginTop: 14 }}>
                    <button 
                      className={`state-choose-btn ${isSelected ? 'btn-active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectState(st.id);
                        onContinueToDashboard(st.id);
                      }}
                    >
                      {isSelected ? (
                        <>
                          <CheckCircle2 size={15} style={{ marginRight: 6 }} />
                          <span>Active Territory — Launch Dashboard</span>
                        </>
                      ) : (
                        <>
                          <span>Select {st.name} Territory</span>
                          <ArrowRight size={14} style={{ marginLeft: 6 }} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
