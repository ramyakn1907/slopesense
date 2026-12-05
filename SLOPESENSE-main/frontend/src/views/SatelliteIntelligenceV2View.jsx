import React, { useEffect, useState } from 'react';
import { Satellite, Search, CheckCircle2 } from 'lucide-react';
import { api } from '../api';

export default function SatelliteIntelligenceV2View({ selectedState }) {
  const [scenes, setScenes] = useState({ live_stac_scenes: [], historical_event_scenes: [] });
  const [changes, setChanges] = useState([]);
  const [deformation, setDeformation] = useState([]);
  const [maxCloud, setMaxCloud] = useState(35);
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    try {
      const [sc, ch, df] = await Promise.all([
        api.getSatelliteScenesV2(selectedState?.state_id || null, maxCloud),
        api.getChangeCandidates(),
        api.getDeformationV2(selectedState?.state_id || null),
      ]);
      setScenes(sc);
      setChanges(ch.candidates || []);
      setDeformation(df.observations || []);
    } catch (e) {
      setMsg(e.message);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedState, maxCloud]);

  const runStacSearch = async () => {
    setMsg('Queuing background Sentinel-1 & Sentinel-2 STAC search...');
    try {
      const res = await api.triggerSatelliteSearchV2({
        state_id: selectedState?.state_id || 'sikkim',
        max_cloud_pct: maxCloud,
      });
      setMsg(res.message);
      setTimeout(loadData, 2500);
    } catch (e) {
      setMsg(e.message);
    }
  };

  const verifyCandidate = async (candidateId, newStatus) => {
    await api.verifyChange(candidateId, newStatus);
    loadData();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="ss2-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Satellite size={18} color="#38bdf8" />
          <strong>Sentinel-1 SAR & Sentinel-2 Optical Intelligence ({selectedState?.name || 'All India'})</strong>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <label style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            Max Cloud %:
            <input className="ss2-input" style={{ width: 68, marginLeft: 6 }} type="number" min="0" max="100" value={maxCloud} onChange={(e) => setMaxCloud(Number(e.target.value))} />
          </label>
          <button type="button" className="ss2-btn" onClick={runStacSearch}>
            <Search size={14} /> Query Live STAC Catalogue
          </button>
        </div>
      </div>

      {msg && <div className="ss2-card" style={{ fontSize: '0.82rem', color: '#bae6fd' }}>{msg}</div>}

      <div className="ss2-grid-2">
        <div className="ss2-card">
          <h3 style={{ margin: '0 0 0.7rem', fontSize: '0.95rem' }}>
            Catalogued Scenes ({(scenes.live_stac_scenes?.length || 0) + (scenes.historical_event_scenes?.length || 0)})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: 360, overflowY: 'auto' }}>
            {[...(scenes.live_stac_scenes || []), ...(scenes.historical_event_scenes || [])].slice(0, 20).map((s, idx) => (
              <div key={s.product_id || idx} style={{ padding: '0.55rem 0.75rem', borderRadius: 8, background: 'rgba(15,23,42,0.75)', border: '1px solid var(--border-subtle)', fontSize: '0.78rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{s.satellite} ({s.sensor})</strong>
                  <span className="ss2-pill ss2-pill-info">{s.quality_status}</span>
                </div>
                <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                  ID: <code>{s.product_id}</code> • Acq: {s.acq_timestamp} • Cloud: {s.cloud_cover_pct ?? 'N/A (SAR)'}%
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="ss2-card">
          <h3 style={{ margin: '0 0 0.7rem', fontSize: '0.95rem' }}>Change Candidates & Deformation Verification</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {changes.map((c) => (
              <div key={c.candidate_id} style={{ padding: '0.65rem 0.75rem', borderRadius: 8, background: 'rgba(15,23,42,0.75)', border: '1px solid var(--border-subtle)', fontSize: '0.8rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{c.location_name}</strong>
                  <span className={`ss2-pill ${c.verification_status === 'VALIDATED' ? 'ss2-pill-ok' : 'ss2-pill-warn'}`}>{c.verification_status}</span>
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.73rem', margin: '0.25rem 0 0.5rem' }}>
                  Method: {c.detection_method} • NDVI Drop: {c.ndvi_drop_score}
                </div>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button type="button" className="ss2-btn" style={{ padding: '0.25rem 0.55rem', fontSize: '0.73rem' }} onClick={() => verifyCandidate(c.candidate_id, 'VALIDATED')}>
                    <CheckCircle2 size={12} /> Verify Scar
                  </button>
                  <button type="button" className="ss2-btn ss2-btn-secondary" style={{ padding: '0.25rem 0.55rem', fontSize: '0.73rem' }} onClick={() => verifyCandidate(c.candidate_id, 'FALSE_POSITIVE')}>
                    Mark False Positive
                  </button>
                </div>
              </div>
            ))}
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.4rem' }}>
              InSAR Deformation Records: <b>{deformation.length}</b> (Unverified backscatter changes are never labeled as confirmed landslides).
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
