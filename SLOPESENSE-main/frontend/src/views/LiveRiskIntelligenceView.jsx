import React, { useEffect, useState } from 'react';
import { CloudRain, RefreshCw, Clock, Thermometer, Wind, Droplets } from 'lucide-react';
import { api } from '../api';

export default function LiveRiskIntelligenceView({ states, selectedState, selectedDistrict, onSelectState, onSelectDistrict }) {
  const [districts, setDistricts] = useState([]);
  const [conditions, setConditions] = useState(null);
  const [freshness, setFreshness] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedState) {
      setDistricts([]);
      return;
    }
    api.getDistrictsV2(selectedState.state_id)
      .then((res) => setDistricts(res.districts || []))
      .catch(() => setDistricts([]));
  }, [selectedState]);

  const loadConditions = async (refresh = false) => {
    setLoading(true);
    setError('');
    try {
      const [cond, stat] = await Promise.all([
        api.getLiveConditions(selectedState?.state_id || 'sikkim', selectedDistrict?.district_id || null, refresh),
        api.getLiveStatus(),
      ]);
      setConditions(cond);
      setFreshness(stat.sources || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConditions(false);
  }, [selectedState, selectedDistrict]);

  const obsW = conditions?.observed_weather;
  const obsR = conditions?.observed_rainfall;
  const forecasts = conditions?.forecasts || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="ss2-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center' }}>
          <CloudRain size={18} color="#38bdf8" />
          <select className="ss2-select" value={selectedState?.state_id || 'sikkim'} onChange={(e) => onSelectState(e.target.value)}>
            {states.map((s) => (
              <option key={s.state_id} value={s.state_id}>{s.name}</option>
            ))}
          </select>
          <select
            className="ss2-select"
            value={selectedDistrict?.district_id || ''}
            onChange={(e) => onSelectDistrict(districts.find((d) => d.district_id === e.target.value) || null)}
          >
            <option value="">Primary District</option>
            {districts.map((d) => (
              <option key={d.district_id} value={d.district_id}>{d.name}</option>
            ))}
          </select>
        </div>

        <button type="button" className="ss2-btn" onClick={() => loadConditions(true)} disabled={loading}>
          <RefreshCw size={14} /> {loading ? 'Syncing Live Feed...' : 'Sync Live Weather & Forecast'}
        </button>
      </div>

      {error && <div className="ss2-card" style={{ color: '#fca5a5' }}>{error}</div>}

      {/* Strictly Separated: Observed vs Forecast */}
      <div className="ss2-grid-2">
        <div className="ss2-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem' }}>MODE 2: Live Observed Weather & Rainfall</h3>
            <span className="ss2-pill ss2-pill-info">{obsW?.source_id || 'UNAVAILABLE'}</span>
          </div>

          {obsW ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.84rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                <div style={{ padding: '0.6rem', borderRadius: 8, background: 'rgba(15,23,42,0.7)' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}><Thermometer size={12} /> Temp</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{obsW.temperature_c ?? '—'} °C</div>
                </div>
                <div style={{ padding: '0.6rem', borderRadius: 8, background: 'rgba(15,23,42,0.7)' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}><Droplets size={12} /> Humidity</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{obsW.humidity_pct ?? '—'} %</div>
                </div>
                <div style={{ padding: '0.6rem', borderRadius: 8, background: 'rgba(15,23,42,0.7)' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}><Wind size={12} /> Wind</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{obsW.wind_speed_kmh ?? '—'} km/h</div>
                </div>
              </div>

              {obsR && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
                  {[
                    ['1h', obsR.rain_1h_mm],
                    ['24h', obsR.rain_24h_mm],
                    ['48h', obsR.rain_48h_mm],
                    ['72h', obsR.rain_72h_mm],
                  ].map(([lbl, val]) => (
                    <div key={lbl} style={{ padding: '0.5rem', borderRadius: 8, background: 'rgba(56,189,248,0.08)', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{lbl} Rain</div>
                      <div style={{ fontWeight: 700 }}>{val ?? '—'} mm</div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <span><Clock size={12} /> Observation: {obsW.observation_timestamp}</span>
                <span>Retrieved: {obsW.retrieved_at}</span>
                <span>Status: <b>{obsW.data_status}</b></span>
              </div>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              No live observation stored yet for this district. Click <b>Sync Live Weather & Forecast</b> to fetch genuine Open-Meteo telemetry.
            </p>
          )}
        </div>

        <div className="ss2-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem' }}>MODE 3: Separated Forecast Horizons (24h / 48h / 72h)</h3>
            <span className="ss2-pill ss2-pill-warn">FORECAST ONLY</span>
          </div>

          {forecasts.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {forecasts.map((fc) => (
                <div
                  key={fc.forecast_id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.65rem 0.8rem',
                    borderRadius: 8,
                    background: 'rgba(15,23,42,0.7)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '0.82rem',
                  }}
                >
                  <div>
                    <strong>+{fc.horizon_hours}h Cumulative Forecast</strong>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      Valid for: {fc.valid_for} • Source: {fc.source_id}
                    </div>
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 700, color: '#fbbf24' }}>
                    {fc.forecast_rain_mm} mm
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              No forecast records stored yet for this district. Sync live conditions to retrieve separated 24h/48h/72h forecasts.
            </p>
          )}
        </div>
      </div>

      {/* Freshness Strip */}
      <div className="ss2-card">
        <h3 style={{ margin: '0 0 0.7rem', fontSize: '0.92rem' }}>Live Weather & Precipitation Source Freshness</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
          {freshness.map((f) => (
            <div key={f.source_id} style={{ padding: '0.55rem 0.8rem', borderRadius: 8, border: '1px solid var(--border-subtle)', background: 'rgba(15,23,42,0.6)', fontSize: '0.78rem' }}>
              <strong>{f.name}</strong>{' '}
              <span className={`ss2-pill ${f.status === 'AVAILABLE' ? 'ss2-pill-ok' : f.status === 'NOT_CONFIGURED' ? 'ss2-pill-muted' : 'ss2-pill-warn'}`}>
                {f.status}
              </span>
              {f.age_minutes !== null && <span style={{ color: 'var(--text-muted)', marginLeft: 6 }}>{f.age_minutes}m ago</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
