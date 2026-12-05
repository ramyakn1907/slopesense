import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, Activity, Database, AlertTriangle, Users, 
  MapPin, CheckCircle2, ChevronRight, Wind, Layers, ArrowRight,
  FileText, ShieldCheck, Eye, Compass, Navigation
} from 'lucide-react';
import GisRiskMap from '../components/GisRiskMap';
import StateCalibrationNotice from '../components/StateCalibrationNotice';
import AnimatedCounter from '../components/AnimatedCounter';
import { api } from '../api';

export default function CommandCentreView({ 
  onNavigateToSlope, 
  onNavigateTab,
  selectedState = null,
  onChangeRegion = null
}) {
  const [stats, setStats] = useState(null);
  const [slopes, setSlopes] = useState([]);
  const [landslides, setLandslides] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [roads, setRoads] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [pendingReports, setPendingReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const stName = selectedState ? selectedState.name : 'Sikkim';
      const [stRes, slRes, lsRes, fRes, setRes, rRes, altRes, repRes] = await Promise.all([
        api.getStats(stName),
        api.getSlopes(stName),
        api.getLandslides(150, null, stName),
        api.getInfrastructure(null, stName),
        api.getSettlements(stName),
        (!selectedState || selectedState.id === 'sikkim') ? api.getRoads(300) : Promise.resolve(null),
        api.getAlerts(null, null, true),
        api.getCitizenReports("SUBMITTED")
      ]);
      setStats(stRes);
      setSlopes(slRes.slopes || []);
      setLandslides(lsRes.events || []);
      setFacilities(fRes.facilities || []);
      setSettlements(setRes.settlements || []);
      setRoads(rRes);
      setAlerts(altRes.alerts || []);
      setPendingReports(repRes.reports || []);
    } catch (err) {
      console.error("Failed to load command centre data:", err);
      setLoadError(err.message || "Failed to connect to backend on port 8000.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedState?.id]);

  const handleAcknowledge = async (alertId) => {
    try {
      await api.acknowledgeAlert(alertId, "District Disaster Coordinator");
      setAlerts(prev => prev.map(a => a.alert_id === alertId ? { ...a, ack_status: 'ACKNOWLEDGED' } : a));
    } catch (e) {
      alert("Failed to acknowledge alert: " + e.message);
    }
  };

  const activeIssuedAlerts = alerts.filter(a => a.workflow_status === 'ISSUED' || !a.workflow_status);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Top Banner & Status Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span className={`badge ${selectedState?.id === 'sikkim' || !selectedState ? 'badge-low' : 'badge-moderate'}`}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: selectedState?.id === 'sikkim' || !selectedState ? '#10b981' : '#f59e0b' }} />
              {selectedState?.id === 'sikkim' || !selectedState ? 'Live Operations Monitoring' : 'Regional Intelligence Active'}
            </span>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
              Target Regional Sector: <strong style={{ color: '#f8fafc' }}>{selectedState ? selectedState.name : 'Sikkim'}</strong>
            </span>
          </div>
          <h1 style={{ fontSize: '1.9rem', color: '#f8fafc', fontWeight: 800, margin: 0 }}>
            {selectedState ? selectedState.name : 'Sikkim'} Command Centre
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: 4 }}>
            Real-time integrated landslide susceptibility, 30m DEM terrain metrics, rainfall observations & infrastructure exposure.
          </p>
        </div>

        {/* Quick Action Links to Part A Subsections */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {onChangeRegion && (
            <button className="btn btn-secondary" onClick={onChangeRegion}>
              <Compass size={14} style={{ marginRight: 6, color: '#00e5ff' }} /> Switch Sector
            </button>
          )}
          <button className="btn btn-secondary" onClick={() => onNavigateTab('alerts')}>
            <AlertTriangle size={14} style={{ marginRight: 6, color: '#f43f5e' }} /> Alerts Workflow
          </button>
          <button className="btn btn-secondary" onClick={() => onNavigateTab('citizen')}>
            <Users size={14} style={{ marginRight: 6, color: '#10b981' }} /> Citizen Field Queue ({pendingReports.length})
          </button>
          <button className="btn btn-primary" onClick={() => onNavigateTab('impact')}>
            <Navigation size={14} style={{ marginRight: 6 }} /> Impact & Routing
          </button>
        </div>
      </div>

      {/* Regional Calibration Notice if non-Sikkim state is selected */}
      <StateCalibrationNotice state={selectedState} onChangeRegion={onChangeRegion} />

      {/* Data Type Distinction Legend */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '10px 16px',
        borderRadius: 10,
        background: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        fontSize: '0.78rem',
        flexWrap: 'wrap'
      }}>
        <span style={{ color: '#94a3b8', fontWeight: 700 }}>PROVENANCE CLASSIFICATION:</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#10b981' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }} />
          <strong>CONFIRMED INCIDENT:</strong> {stats ? stats.historical_landslide_events : '...'} Peer-Reviewed {selectedState ? selectedState.name : 'Sikkim'} Events
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#f59e0b' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b' }} />
          <strong>UNVERIFIED REPORT:</strong> Grassroots Citizen Observation (Pending Review)
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#38bdf8' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#38bdf8' }} />
          <strong>MODEL ESTIMATE:</strong> {selectedState?.id === 'sikkim' || !selectedState ? 'Calibrated Random Forest Inference (v1.0)' : 'Model Calibration Pending (Local Training Required)'}
        </span>
      </div>

      {loadError && (
        <div style={{ 
          padding: '14px 18px', 
          borderRadius: 10, 
          background: 'rgba(239, 68, 68, 0.1)', 
          border: '1px solid rgba(239, 68, 68, 0.25)', 
          color: '#fca5a5', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          gap: 12
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: '0.85rem' }}>
              <strong>Backend Unavailable:</strong> Live operational metrics could not be loaded. Please ensure the backend server is running.
            </span>
          </div>
          <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '4px 12px' }} onClick={loadData}>
            Retry
          </button>
        </div>
      )}

      {/* KPI Tiles with Animated Number Counters */}
      <div className="grid-4">
        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.82rem', fontWeight: 600 }}>
            <span style={{ display: 'flex', alignItems: 'center' }}>
              <span className="status-dot-pulse" style={{ background: '#f43f5e', boxShadow: '0 0 8px #f43f5e', width: 7, height: 7, marginRight: 6 }} />
              ACTIVE WARNINGS
            </span>
            <AlertTriangle size={18} color="#f43f5e" />
          </div>
          <div style={{ fontSize: '2.1rem', fontWeight: 800, color: '#fb7185', margin: '10px 0 4px 0' }}>
            <AnimatedCounter value={activeIssuedAlerts.length} />
          </div>
          <div style={{ fontSize: '0.75rem', color: '#fda4af' }}>
            Officially issued early warnings
          </div>
        </div>

        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.82rem', fontWeight: 600 }}>
            <span style={{ display: 'flex', alignItems: 'center' }}>
              <span className="status-dot-pulse" style={{ background: '#f59e0b', boxShadow: '0 0 8px #f59e0b', width: 7, height: 7, marginRight: 6 }} />
              UNVERIFIED CITIZEN REPORTS
            </span>
            <Users size={18} color="#f59e0b" />
          </div>
          <div style={{ fontSize: '2.1rem', fontWeight: 800, color: '#fbbf24', margin: '10px 0 4px 0' }}>
            <AnimatedCounter value={pendingReports.length} />
          </div>
          <div style={{ fontSize: '0.75rem', color: '#fde68a' }}>
            Awaiting duty engineer verification
          </div>
        </div>

        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.82rem', fontWeight: 600 }}>
            <span>CONFIRMED LANDSLIDES</span>
            <ShieldAlert size={18} color="#10b981" />
          </div>
          <div style={{ fontSize: '2.1rem', fontWeight: 800, color: '#f8fafc', margin: '10px 0 4px 0' }}>
            <AnimatedCounter value={stats ? stats.historical_landslide_events : null} />
          </div>
          <div style={{ fontSize: '0.75rem', color: '#a7f3d0' }}>
            Banerjee et al. 2023 peer-reviewed
          </div>
        </div>

        <div className="stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', fontSize: '0.82rem', fontWeight: 600 }}>
            <span>CRITICAL FACILITIES</span>
            <Users size={18} color="#06b6d4" />
          </div>
          <div style={{ fontSize: '2.1rem', fontWeight: 800, color: '#f8fafc', margin: '10px 0 4px 0' }}>
            <AnimatedCounter value={stats ? stats.critical_facilities_mapped : null} />
          </div>
          <div style={{ fontSize: '0.75rem', color: '#67e8f9' }}>
            OSM hospitals, clinics, police, fire
          </div>
        </div>
      </div>

      {/* Main Interactive Map & Slopes Column */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.9fr 1fr', gap: 24 }}>
        {/* Left: GIS Map */}
        <div className="glass-panel" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: '1.15rem', color: '#f8fafc' }}>Interactive Geospatial Risk Map</h2>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
                Multi-layer visualization showing Copernicus 30m DEM slope gradients, verified events, and OSM lifelines.
              </p>
            </div>
            <span className="badge badge-low">Live Vector Feed</span>
          </div>

          <GisRiskMap 
            mapId="command-centre-gis-map"
            slopes={slopes}
            landslides={landslides}
            facilities={facilities}
            settlements={settlements}
            roads={roads}
            onSelectSlope={(slopeId) => onNavigateToSlope(slopeId)}
            selectedState={selectedState}
            height="520px"
          />
        </div>

        {/* Right: Monitored Slope Corridors Ranking */}
        <div className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: '1.1rem', color: '#f8fafc' }}>
              {selectedState ? selectedState.name : 'Sikkim'} Corridors ({slopes.length})
            </h2>
            <span style={{ 
              fontSize: '0.72rem', 
              padding: '2px 8px', 
              borderRadius: 4, 
              fontWeight: 700, 
              background: (!selectedState || selectedState.id === 'sikkim') ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
              color: (!selectedState || selectedState.id === 'sikkim') ? '#10b981' : '#f59e0b',
              border: `1px solid ${(!selectedState || selectedState.id === 'sikkim') ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`
            }}>
              {(!selectedState || selectedState.id === 'sikkim') ? 'Calibrated Model' : 'Calibration Pending'}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, overflowY: 'auto', maxHeight: 480 }}>
            {slopes.length > 0 ? (
              slopes.map((s) => (
                <div 
                  key={s.slope_id}
                  onClick={() => onNavigateToSlope(s.slope_id)}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.4)'}
                  onMouseLeave={(e) => e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)'}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#f8fafc', marginBottom: 2 }}>{s.name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      {s.district} • Slope: <span style={{ color: '#f8fafc' }}>{s.slope_deg}°</span> • {s.elevation_m}m
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <span className={`badge badge-${(s.hazard_level || 'LOW').toLowerCase()}`}>
                      {s.hazard_level} ({s.risk_score})
                    </span>
                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: 4 }}>
                      {s.nearest_road ? s.nearest_road.substring(0, 20) : 'Highway Link'}...
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ padding: '30px 16px', textAlign: 'center', color: '#94a3b8' }}>
                <div style={{ fontWeight: 700, color: '#f59e0b', fontSize: '0.95rem', marginBottom: 6 }}>
                  No Slope Corridors Ingested
                </div>
                <div style={{ fontSize: '0.78rem', lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                  Slope corridors for <strong>{selectedState?.name || 'this state'}</strong> will appear here once registered.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2-Column Feeds: Active Warnings Feed & Unverified Citizen Reports Requiring Review */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 24 }}>
        {/* Left: Active Warnings Feed */}
        <div className="glass-panel" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle color="#f43f5e" size={18} />
              <h2 style={{ fontSize: '1.15rem', color: '#f8fafc', margin: 0 }}>Active Warnings Summary</h2>
            </div>
            <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => onNavigateTab('alerts')}>
              View Alerts Workflow &rarr;
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {activeIssuedAlerts.slice(0, 3).map(a => (
              <div 
                key={a.alert_id}
                style={{
                  padding: '14px 16px',
                  borderRadius: '10px',
                  background: a.severity === 'CRITICAL' ? 'rgba(244, 63, 94, 0.08)' : 'rgba(245, 158, 11, 0.08)',
                  border: a.severity === 'CRITICAL' ? '1px solid rgba(244, 63, 94, 0.25)' : '1px solid rgba(245, 158, 11, 0.25)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span className={`badge badge-${a.severity?.toLowerCase() || 'moderate'}`}>{a.severity}</span>
                  <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{a.alert_id}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#f8fafc' }}>{a.location_name}</div>
                <p style={{ fontSize: '0.82rem', color: '#cbd5e1', margin: '4px 0 8px 0', lineHeight: 1.4 }}>{a.message}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem' }}>
                  <span style={{ color: '#38bdf8' }}>Action: {a.recommended_action}</span>
                  {a.ack_status === 'UNACKNOWLEDGED' && (
                    <button className="btn btn-primary" style={{ fontSize: '0.72rem', padding: '3px 8px' }} onClick={() => handleAcknowledge(a.alert_id)}>
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Unreviewed Citizen Reports */}
        <div className="glass-panel" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users color="#f59e0b" size={18} />
              <h2 style={{ fontSize: '1.15rem', color: '#f8fafc', margin: 0 }}>Unreviewed Citizen Reports</h2>
            </div>
            <button className="btn btn-secondary" style={{ fontSize: '0.75rem', padding: '4px 10px' }} onClick={() => onNavigateTab('citizen')}>
              Open Review Queue &rarr;
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pendingReports.length === 0 ? (
              <div style={{ padding: 20, textAlign: 'center', color: '#94a3b8', fontSize: '0.84rem' }}>
                All citizen reports have been reviewed.
              </div>
            ) : (
              pendingReports.slice(0, 3).map(rep => (
                <div key={rep.report_id} style={{
                  padding: '12px 14px', borderRadius: 8, background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.06)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span className="badge badge-moderate" style={{ fontSize: '0.7rem' }}>UNVERIFIED • {rep.category}</span>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{rep.report_id}</span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#f8fafc' }}>{rep.location_name}</div>
                  <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: 2, lineHeight: 1.3 }}>{rep.description}</div>
                  <div style={{ marginTop: 6, fontSize: '0.72rem', color: '#94a3b8' }}>
                    Observer: {rep.reporter_name || 'Community'} • {new Date(rep.observation_time).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
