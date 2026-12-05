import React, { useEffect, useState } from 'react';
import { HeartPulse, Database, Cpu } from 'lucide-react';
import { api } from '../api';

export default function DataModelHealthV2View() {
  const [health, setHealth] = useState(null);
  const [models, setModels] = useState([]);
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    Promise.all([
      api.getNationalDataHealth(),
      api.getModelsRegistryV2(),
      api.getIngestionJobs(),
    ])
      .then(([h, m, j]) => {
        setHealth(h);
        setModels(m.models || []);
        setJobs(j.jobs || []);
      })
      .catch(() => {});
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="ss2-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <HeartPulse size={18} color="#10b981" />
          <strong>Data Freshness, Ingestion Health & Regional Model Registry</strong>
        </div>
        <span className="ss2-pill ss2-pill-info">
          DB Engine: {health?.database?.active_engine || 'sqlite'}
        </span>
      </div>

      {/* External Connectors */}
      <div className="ss2-card">
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Database size={15} color="#38bdf8" /> External Data Connectors
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.75rem' }}>
          {(health?.sources || []).map((s) => (
            <div key={s.source_id} style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(15,23,42,0.75)', border: '1px solid var(--border-subtle)', fontSize: '0.8rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <strong>{s.name}</strong>
                <span className={`ss2-pill ${s.status === 'AVAILABLE' ? 'ss2-pill-ok' : s.status === 'NOT_CONFIGURED' ? 'ss2-pill-muted' : 'ss2-pill-warn'}`}>
                  {s.status}
                </span>
              </div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.73rem' }}>
                ID: <code>{s.source_id}</code> • Configured: {s.configured ? 'Yes' : `Missing: ${s.missing_credentials.join(', ')}`}
              </div>
              {s.latest_observation_timestamp && (
                <div style={{ color: 'var(--text-secondary)', fontSize: '0.73rem', marginTop: 3 }}>
                  Latest Obs: {s.latest_observation_timestamp} ({s.age_minutes}m ago)
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Regional Model Registry */}
      <div className="ss2-card">
        <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Cpu size={15} color="#818cf8" /> Regional ML Model Registry
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {models.map((m) => (
            <div key={m.model_id} style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(15,23,42,0.75)', border: '1px solid var(--border-subtle)', fontSize: '0.8rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                <strong>{m.model_name} (<code>{m.model_id}</code>)</strong>
                <span className={`ss2-pill ${m.calibration_status === 'VALIDATED_SIKKIM_PILOT' ? 'ss2-pill-ok' : 'ss2-pill-warn'}`}>
                  {m.calibration_status}
                </span>
              </div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: 4 }}>
                Zone: <b>{m.geo_zone}</b> • Region: {m.trained_on_region} • Strategy: {m.validation_strategy}
              </div>
              {m.roc_auc !== null && (
                <div style={{ color: '#34d399', fontSize: '0.76rem', marginTop: 4 }}>
                  ROC-AUC: <b>{m.roc_auc}</b> | PR-AUC: <b>{m.pr_auc}</b> | Precision: <b>{m.precision_score}</b> | Recall: <b>{m.recall_score}</b>
                </div>
              )}
              <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: 3 }}>{m.limitations}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Ingestion Jobs */}
      <div className="ss2-card">
        <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem' }}>Recent Ingestion Jobs ({jobs.length})</h3>
        {jobs.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>No ingestion jobs executed yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.76rem' }}>
            {jobs.slice(0, 10).map((j) => (
              <div key={j.job_id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0.6rem', borderRadius: 6, background: 'rgba(15,23,42,0.5)' }}>
                <span><code>{j.source_id}</code> — {j.started_at}</span>
                <span><b>{j.status}</b> ({j.records_ingested} records)</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
