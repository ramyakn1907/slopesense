import React, { useState } from 'react';
import { Cpu, Bot, Sliders, ShieldAlert } from 'lucide-react';
import { api } from '../api';
import DigitalTwinSimulatorView from './DigitalTwinSimulatorView';

export default function AIPredictionV2View({ selectedState }) {
  const [subTab, setSubTab] = useState('predict');
  const [form, setForm] = useState({
    slope_deg: 36,
    elevation_m: 1450,
    tri: 3.1,
    precip_24h_mm: 45,
    precip_48h_mm: 85,
    precip_72h_mm: 130,
    api_7d_mm: 65,
    dist_to_road_m: 85,
    forecast_precip_mm: 95,
    horizon_hours: 24,
  });
  const [currentRes, setCurrentRes] = useState(null);
  const [forecastRes, setForecastRes] = useState(null);
  const [loading, setLoading] = useState(false);

  // Copilot v2 state
  const [copilotQuery, setCopilotQuery] = useState('');
  const [copilotRes, setCopilotRes] = useState(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  const runPrediction = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const stateId = selectedState?.state_id || 'sikkim';
      const geoZone = selectedState?.geo_zone || 'HIMALAYAN';
      const basePayload = {
        location_id: `${stateId}_custom`,
        state_id: stateId,
        geo_zone: geoZone,
        slope_deg: Number(form.slope_deg),
        elevation_m: Number(form.elevation_m),
        tri: Number(form.tri),
        precip_24h_mm: Number(form.precip_24h_mm),
        precip_48h_mm: Number(form.precip_48h_mm),
        precip_72h_mm: Number(form.precip_72h_mm),
        api_7d_mm: Number(form.api_7d_mm),
        dist_to_road_m: Number(form.dist_to_road_m),
      };
      const [cur, fc] = await Promise.all([
        api.predictCurrentRiskV2(basePayload),
        api.predictForecastRiskV2({
          ...basePayload,
          horizon_hours: Number(form.horizon_hours),
          forecast_precip_mm: Number(form.forecast_precip_mm),
        }),
      ]);
      setCurrentRes(cur);
      setForecastRes(fc);
    } finally {
      setLoading(false);
    }
  };

  const askCopilot = async (e) => {
    e.preventDefault();
    if (!copilotQuery.trim()) return;
    setCopilotLoading(true);
    try {
      const res = await api.queryCopilotV2(copilotQuery, selectedState?.state_id || null);
      setCopilotRes(res);
    } finally {
      setCopilotLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button type="button" className={`ss2-btn ${subTab === 'predict' ? '' : 'ss2-btn-secondary'}`} onClick={() => setSubTab('predict')}>
          <Cpu size={14} /> Dynamic & Forecast Risk
        </button>
        <button type="button" className={`ss2-btn ${subTab === 'copilot' ? '' : 'ss2-btn-secondary'}`} onClick={() => setSubTab('copilot')}>
          <Bot size={14} /> AI Disaster Copilot v2
        </button>
        <button type="button" className={`ss2-btn ${subTab === 'twin' ? '' : 'ss2-btn-secondary'}`} onClick={() => setSubTab('twin')}>
          <Sliders size={14} /> Digital Twin Simulator
        </button>
      </div>

      {subTab === 'predict' && (
        <div className="ss2-grid-2">
          <form className="ss2-card" onSubmit={runPrediction} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem' }}>
              Terrain & Hydrometeorological Inputs ({selectedState?.name || 'Sikkim'})
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem', fontSize: '0.8rem' }}>
              {[
                ['slope_deg', 'Slope Angle (°)'],
                ['elevation_m', 'Elevation (m)'],
                ['tri', 'Terrain Roughness (TRI)'],
                ['dist_to_road_m', 'Dist to Road (m)'],
                ['precip_24h_mm', 'Observed 24h Rain (mm)'],
                ['precip_72h_mm', 'Observed 72h Rain (mm)'],
                ['api_7d_mm', 'Antecedent 7d API (mm)'],
                ['forecast_precip_mm', 'Forecast Rain (mm)'],
              ].map(([key, label]) => (
                <label key={key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>{label}</span>
                  <input
                    className="ss2-input"
                    type="number"
                    step="0.1"
                    value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Forecast Horizon</span>
              <select className="ss2-select" value={form.horizon_hours} onChange={(e) => setForm({ ...form, horizon_hours: Number(e.target.value) })}>
                <option value={24}>+24 Hours</option>
                <option value={48}>+48 Hours</option>
                <option value={72}>+72 Hours</option>
              </select>
            </label>
            <button type="submit" className="ss2-btn" disabled={loading}>
              {loading ? 'Running Engine...' : 'Run Current & Forecast Risk'}
            </button>
          </form>

          <div className="ss2-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem' }}>Model Output & Local Explanation</h3>
            {currentRes ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <div style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(15,23,42,0.75)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>CURRENT RISK ({currentRes.risk_category.toUpperCase()})</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700 }}>{currentRes.risk_score}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                      Calibrated Prob: {currentRes.calibrated_probability ?? 'N/A (Pending)'}
                    </div>
                  </div>
                  <div style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(15,23,42,0.75)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>+{form.horizon_hours}H FORECAST ({forecastRes?.risk_category?.toUpperCase()})</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#fbbf24' }}>{forecastRes?.risk_score}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                      Confidence: {currentRes.confidence} | Uncertainty: {currentRes.uncertainty}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  <ShieldAlert size={13} /> Regional Validation: <b>{currentRes.regional_validation_status}</b> • Model: <code>{currentRes.model_version}</code>
                </div>

                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.4rem' }}>Prediction-Specific Local Contributions</div>
                  {(currentRes.contributing_factors || []).map((f) => (
                    <div key={f.feature} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', padding: '0.3rem 0', borderBottom: '1px solid var(--border-subtle)' }}>
                      <span><code>{f.feature}</code> ({f.input_value})</span>
                      <span style={{ color: f.direction === 'INCREASES_RISK' ? '#f87171' : '#34d399' }}>
                        {f.local_contribution > 0 ? '+' : ''}{f.local_contribution} ({f.method})
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                Submit terrain and rainfall parameters to compute static susceptibility, current risk, forecast risk, and local feature attributions.
              </p>
            )}
          </div>
        </div>
      )}

      {subTab === 'copilot' && (
        <div className="ss2-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <h3 style={{ margin: 0, fontSize: '0.95rem' }}>India-Wide Evidence-Grounded Disaster Copilot</h3>
          <form onSubmit={askCopilot} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              className="ss2-input"
              style={{ flex: 1, minWidth: 240 }}
              placeholder="Ask e.g. 'What is the current situation in Wayanad?' or 'Which locations have stale weather data?'"
              value={copilotQuery}
              onChange={(e) => setCopilotQuery(e.target.value)}
            />
            <button type="submit" className="ss2-btn" disabled={copilotLoading}>
              {copilotLoading ? 'Retrieving...' : 'Ask Copilot'}
            </button>
          </form>

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            {[
              'What is the current situation in Wayanad?',
              'Which locations have stale weather data?',
              'What changed in the latest satellite observation?',
              'Which districts currently have elevated risk?',
            ].map((sample) => (
              <button key={sample} type="button" className="ss2-btn ss2-btn-secondary" style={{ fontSize: '0.74rem', padding: '0.3rem 0.6rem' }} onClick={() => setCopilotQuery(sample)}>
                {sample}
              </button>
            ))}
          </div>

          {copilotRes && (
            <div style={{ padding: '0.9rem', borderRadius: 10, background: 'rgba(15,23,42,0.8)', border: '1px solid var(--border-subtle)', fontSize: '0.83rem', whiteSpace: 'pre-wrap' }}>
              {copilotRes.answer}
              <div style={{ marginTop: '0.75rem', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                Sources: {(copilotRes.sources_cited || []).join(' • ')} | Status: {copilotRes.prediction_status}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'twin' && <DigitalTwinSimulatorView selectedState={selectedState} />}
    </div>
  );
}
