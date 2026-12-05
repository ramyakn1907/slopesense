import React, { useEffect, useState } from 'react';
import { Globe2, AlertTriangle, Activity, Database, MapPin, ShieldCheck } from 'lucide-react';
import { api } from '../api';
import IndiaNationalMap from '../components/IndiaNationalMap';

const COVERAGE_BADGE = {
  VALIDATED_PREDICTION_AVAILABLE: { cls: 'ss2-pill-ok', label: 'Validated Prediction' },
  HISTORICAL_DATA_AVAILABLE: { cls: 'ss2-pill-info', label: 'Historical Data' },
  MODEL_CALIBRATION_PENDING: { cls: 'ss2-pill-warn', label: 'Calibration Pending' },
  GEOGRAPHICALLY_REGISTERED: { cls: 'ss2-pill-muted', label: 'Registered' },
};

export default function NationalCommandCentreView({
  states,
  selectedState,
  selectedDistrict,
  onSelectState,
  onSelectDistrict,
}) {
  const [overview, setOverview] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [selectedCell, setSelectedCell] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.getNationalOverview(), api.getNationalAlerts()])
      .then(([ov, al]) => {
        setOverview(ov);
        setAlerts((al.alerts || []).slice(0, 6));
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!selectedState) {
      setDistricts([]);
      return;
    }
    api.getDistrictsV2(selectedState.state_id)
      .then((res) => setDistricts(res.districts || []))
      .catch(() => setDistricts([]));
  }, [selectedState]);

  const geo = overview?.geography || {};
  const ops = overview?.operational_metrics || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {error && (
        <div className="ss2-card" style={{ borderColor: 'rgba(239,68,68,0.4)', color: '#fca5a5' }}>
          Backend connection notice: {error}
        </div>
      )}

      {/* Honest National KPI Row */}
      <div className="ss2-grid-4">
        <div className="ss2-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
            <span>ADMIN COVERAGE</span>
            <Globe2 size={16} color="#38bdf8" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {geo.total_admin_entities ?? '—'} <span style={{ fontSize: '0.85rem', fontWeight: 400, color: 'var(--text-secondary)' }}>States & UTs</span>
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            {geo.districts_registered ?? 0} priority districts • {geo.validated_prediction_states ?? 0} validated pilot
          </div>
        </div>

        <div className="ss2-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
            <span>HISTORICAL INVENTORY</span>
            <Database size={16} color="#10b981" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {ops.historical_landslide_events ?? '—'}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            Verified events in DB • {geo.nrsc_atlas_covered_states ?? 0} NRSC-covered states/UTs
          </div>
        </div>

        <div className="ss2-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
            <span>ACTIVE ALERT CANDIDATES</span>
            <AlertTriangle size={16} color="#f59e0b" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {ops.active_alert_candidates ?? '—'}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            {ops.official_issued_warnings ?? 0} official issued warnings
          </div>
        </div>

        <div className="ss2-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
            <span>MONITORED SLOPES</span>
            <Activity size={16} color="#818cf8" />
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 700, marginTop: '0.35rem' }}>
            {ops.monitored_slopes ?? '—'}
          </div>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
            {ops.unverified_citizen_reports ?? 0} pending citizen reports
          </div>
        </div>
      </div>

      {/* State & District Drilldown Selector */}
      <div className="ss2-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <MapPin size={16} color="#38bdf8" />
          <select
            className="ss2-select"
            aria-label="Select State or Union Territory"
            value={selectedState?.state_id || ''}
            onChange={(e) => onSelectState(e.target.value || null)}
          >
            <option value="">All India (36 States & UTs)</option>
            {states.map((s) => (
              <option key={s.state_id} value={s.state_id}>
                {s.name} ({s.geo_zone})
              </option>
            ))}
          </select>

          <select
            className="ss2-select"
            aria-label="Select District"
            value={selectedDistrict?.district_id || ''}
            onChange={(e) => {
              const found = districts.find((d) => d.district_id === e.target.value) || null;
              onSelectDistrict(found);
            }}
            disabled={!selectedState}
          >
            <option value="">All Districts in State</option>
            {districts.map((d) => (
              <option key={d.district_id} value={d.district_id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {selectedState && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className={`ss2-pill ${(COVERAGE_BADGE[selectedState.coverage_status] || COVERAGE_BADGE.GEOGRAPHICALLY_REGISTERED).cls}`}>
              <ShieldCheck size={12} />
              {(COVERAGE_BADGE[selectedState.coverage_status] || COVERAGE_BADGE.GEOGRAPHICALLY_REGISTERED).label}
            </span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Model: <b>{selectedState.model_status}</b>
            </span>
          </div>
        )}
      </div>

      {/* Main Map + Right Intelligence Panel */}
      <div className="ss2-grid-map">
        <IndiaNationalMap
          selectedState={selectedState}
          selectedDistrict={selectedDistrict}
          states={states}
          onSelectState={onSelectState}
          onSelectLocation={setSelectedCell}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="ss2-card">
            <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem' }}>Selected Geography / Cell</h3>
            {selectedCell ? (
              <div style={{ fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <div><strong>State:</strong> {selectedCell.state_name || 'Outside State Bounds'}</div>
                <div><strong>Zone:</strong> {selectedCell.geo_zone || 'N/A'}</div>
                <div><strong>Grid Resolution:</strong> {selectedCell.resolution_m} m</div>
                <div><strong>Category:</strong> {selectedCell.risk_category}</div>
                <div><strong>Data Status:</strong> {selectedCell.data_status}</div>
                <div><strong>Historical Events in Cell:</strong> {selectedCell.historical_events_in_cell}</div>
              </div>
            ) : selectedState ? (
              <div style={{ fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <div><strong>{selectedState.name}</strong> ({selectedState.state_type})</div>
                <div><strong>Capital:</strong> {selectedState.capital}</div>
                <div><strong>Geo Zone:</strong> {selectedState.geo_zone}</div>
                <div><strong>Historical Landslides:</strong> {selectedState.historical_landslides_count}</div>
                <div><strong>NRSC Atlas Coverage:</strong> {selectedState.nrsc_covered ? 'Yes (1998–2022)' : 'No'}</div>
                <div><strong>Model Status:</strong> {selectedState.model_status}</div>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Click any state marker or spatial risk cell on the India map to inspect regional calibration status and historical landslide density.
              </p>
            )}
          </div>

          <div className="ss2-card" style={{ flex: 1 }}>
            <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem' }}>Recent Alert Queue</h3>
            {alerts.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>No active alerts.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {alerts.map((a) => (
                  <div
                    key={a.alert_id}
                    style={{
                      padding: '0.55rem 0.7rem',
                      borderRadius: '8px',
                      background: 'rgba(15,23,42,0.7)',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '0.8rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                      <strong>{a.location_name}</strong>
                      <span className={`ss2-pill ${a.severity === 'CRITICAL' ? 'ss2-pill-crit' : 'ss2-pill-warn'}`}>
                        {a.severity}
                      </span>
                    </div>
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.73rem' }}>
                      {a.alert_tier} • Status: {a.workflow_status}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
