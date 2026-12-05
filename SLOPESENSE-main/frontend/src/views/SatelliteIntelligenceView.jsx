import React, { useState, useEffect } from 'react';
import { 
  Satellite, Image, Calendar, Cloud, CheckCircle, XCircle, 
  ExternalLink, Layers, Eye, AlertCircle, Sparkles
} from 'lucide-react';
import { api } from '../api';

export default function SatelliteIntelligenceView() {
  const [matches, setMatches] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [cloudFilter, setCloudFilter] = useState(50);
  const [loading, setLoading] = useState(true);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [selectedMatch]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [mRes, cRes] = await Promise.all([
          api.getSatelliteMatches(),
          api.getChangeCandidates()
        ]);
        const mList = mRes.matches || [];
        setMatches(mList);
        if (mList.length > 0) setSelectedMatch(mList[0]);
        setCandidates(cRes.candidates || []);
      } catch (e) {
        console.error("Failed to load satellite data:", e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleVerify = async (candidateId, newStatus) => {
    try {
      await api.verifyChange(candidateId, newStatus);
      setCandidates(prev => prev.map(c => c.candidate_id === candidateId ? { ...c, status: newStatus } : c));
    } catch (e) {
      alert("Failed to update status: " + e.message);
    }
  };

  const filteredMatches = matches.filter(m => m.cloud_cover_pct <= cloudFilter);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <span className="badge badge-low">
            <Satellite size={12} /> Copernicus Space Ecosystem
          </span>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Sentinel-2 MSI (10m Optical) & Sentinel-1 SAR</span>
        </div>
        <h1 style={{ fontSize: '1.9rem', color: '#f8fafc', fontWeight: 800 }}>Satellite-Based Landscape Change Intelligence</h1>
        <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: 4 }}>
          Pre/post monsoon satellite imagery matching, cloud filtering, and candidate scar detection.
        </p>
      </div>

      {/* Limitations Advisory Alert */}
      <div style={{ padding: '14px 18px', borderRadius: '12px', background: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.25)', display: 'flex', alignItems: 'center', gap: 12 }}>
        <AlertCircle size={20} color="#f59e0b" style={{ flexShrink: 0 }} />
        <div style={{ fontSize: '0.84rem', color: '#cbd5e1', lineHeight: 1.4 }}>
          <strong style={{ color: '#fcd34d' }}>Remote Sensing Monsoon Caveat:</strong> In Northeast India, peak monsoon optical observations suffer from persistent cloud contamination (&gt;60%). Pre-monsoon (April/May) and post-monsoon (October/November) scenes provide clear surface reflectance for validated change detection.
        </div>
      </div>

      {/* Main Grid: Scene Browser vs Candidate Detection Workflow */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1.9fr', gap: 24 }}>
        {/* Left: Matched Scenes Table & Filters */}
        <div className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: '1.1rem', color: '#f8fafc' }}>Matched Observations</h2>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{filteredMatches.length} scenes</span>
          </div>

          {/* Cloud Cover Slider Filter */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#94a3b8', marginBottom: 4 }}>
              <span>Max Cloud Cover:</span>
              <strong style={{ color: '#f8fafc' }}>{cloudFilter}%</strong>
            </div>
            <input 
              type="range" min="10" max="80" step="5" 
              className="slider-control" 
              value={cloudFilter} 
              onChange={(e) => setCloudFilter(parseInt(e.target.value))}
            />
          </div>

          {/* Scene List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 520, overflowY: 'auto' }}>
            {filteredMatches.map(m => {
              const isSelected = selectedMatch?.product_id === m.product_id;
              return (
                <div 
                  key={`${m.product_id}-${m.role}`}
                  onClick={() => setSelectedMatch(m)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: isSelected ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                    border: isSelected ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255, 255, 255, 0.05)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, fontSize: '0.82rem', color: '#f8fafc' }}>
                      {m.role === 'pre_monsoon' ? 'Pre-Monsoon' : m.role === 'post_monsoon' ? 'Post-Monsoon' : 'Event Window'}
                    </span>
                    <span className="badge badge-low" style={{ fontSize: '0.68rem', padding: '2px 6px' }}>
                      {m.acq_date}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    Scene: <span style={{ color: '#cbd5e1' }}>{m.product_id.substring(0, 18)}...</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: '0.72rem' }}>
                    <span style={{ color: '#64748b' }}>Cloud: {m.cloud_cover_pct}%</span>
                    <span style={{ color: '#10b981', fontWeight: 600 }}>{m.usability}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Scene Preview & Change Detection Candidates */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Selected Scene Viewer */}
          {selectedMatch && (
            <div className="glass-panel" style={{ padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: '0.85rem', color: '#38bdf8', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    Satellite-Derived Terrain Intelligence
                  </div>
                  <h3 style={{ fontSize: '1.2rem', color: '#f8fafc', fontWeight: 700, marginTop: 4 }}>
                    {selectedMatch.satellite} {selectedMatch.sensor} ({selectedMatch.product_id})
                  </h3>
                  <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 3 }}>
                    Acquired: <strong style={{ color: '#f8fafc' }}>{selectedMatch.acq_date}</strong> • Cloud Cover: <strong style={{ color: selectedMatch.cloud_cover_pct < 20 ? '#10b981' : '#f59e0b' }}>{selectedMatch.cloud_cover_pct}%</strong> • Resolution: <strong style={{ color: '#f8fafc' }}>10m Optical MSI</strong>
                  </div>
                </div>

                <a 
                  href={selectedMatch.asset_url} 
                  target="_blank" 
                  rel="noreferrer"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                >
                  <ExternalLink size={14} /> Open Full COG Asset
                </a>
              </div>

              {/* Real Imagery Preview Thumbnail with Satellite Scan Effects */}
              <div 
                className="satellite-scan-container"
                style={{ 
                  width: '100%', 
                  minHeight: 240, 
                  borderRadius: '12px', 
                  overflow: 'hidden', 
                  background: '#020617',
                  border: '1px solid rgba(0, 229, 255, 0.25)',
                  boxShadow: '0 0 20px rgba(0, 229, 255, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative'
                }}
              >
                {/* Precision HUD Reticle Corners */}
                <div className="telemetry-corner-tl" />
                <div className="telemetry-corner-br" />

                {/* Animated Satellite Radar Sweep Laser */}
                <div className="satellite-scan-line" />

                {imageError || !selectedMatch.asset_url ? (
                  <div style={{ textAlign: 'center', padding: '28px 20px', color: '#94a3b8' }}>
                    <Satellite size={40} color="#06b6d4" style={{ marginBottom: 10, opacity: 0.8 }} />
                    <div style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.92rem' }}>
                      Remote Sensing Scene Metadata Verified
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 4, maxWidth: 380, margin: '6px auto 14px' }}>
                      Raw multi-band Cloud-Optimized GeoTIFF (COG) stored on AWS S3 Earth Search. Direct in-browser rendering falls back to catalog link.
                    </div>
                    <a
                      href={selectedMatch.asset_url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary"
                      style={{ fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 14px' }}
                    >
                      <ExternalLink size={13} /> Access Direct COG Tile on AWS
                    </a>
                  </div>
                ) : (
                  <>
                    <img 
                      src={selectedMatch.asset_url} 
                      alt="Sentinel Scene Preview"
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        objectFit: 'cover',
                        transition: 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.03)'}
                      onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                      onError={() => setImageError(true)}
                    />
                    <div style={{
                      position: 'absolute',
                      bottom: 12,
                      left: 12,
                      background: 'rgba(15, 23, 42, 0.88)',
                      backdropFilter: 'blur(8px)',
                      padding: '4px 10px',
                      borderRadius: '6px',
                      fontSize: '0.72rem',
                      color: '#f8fafc',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      border: '1px solid rgba(255, 255, 255, 0.1)'
                    }}>
                      <span className="status-dot-pulse" style={{ width: 6, height: 6, marginRight: 0 }} />
                      Direct Sentinel-2 L2A Level Reflection Preview
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Detected Landscape Change Candidates */}
          <div className="glass-panel" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', color: '#f8fafc' }}>Detected Landscape Change Candidates</h3>
                <p style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Candidate scars identified via multitemporal NDVI differencing and SAR coherence loss.
                </p>
              </div>
              <Sparkles size={18} color="#06b6d4" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {candidates.map(c => (
                <div 
                  key={c.candidate_id}
                  style={{
                    padding: '16px 18px',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.07)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 14
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                      <span className={`badge badge-${c.status === 'VALIDATED' ? 'validated' : c.status === 'CANDIDATE' ? 'moderate' : 'critical'}`}>
                        {c.status}
                      </span>
                      <span style={{ fontWeight: 600, fontSize: '0.92rem', color: '#f8fafc' }}>{c.location_name}</span>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      Method: <span style={{ color: '#cbd5e1' }}>{c.method}</span> • NDVI Drop: <strong style={{ color: '#fb7185' }}>{c.ndvi_drop}</strong> • Scar Area: {c.area_sqm} m²
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: 2 }}>
                      Confidence: {(c.detection_confidence * 100).toFixed(0)}% • Coordinates: ({c.latitude}, {c.longitude})
                    </div>
                  </div>

                  {/* Verification Workflow Actions */}
                  <div style={{ display: 'flex', gap: 8 }}>
                    {c.status === 'CANDIDATE' ? (
                      <>
                        <button 
                          className="btn btn-primary" 
                          style={{ fontSize: '0.75rem', padding: '6px 12px' }}
                          onClick={() => handleVerify(c.candidate_id, 'VALIDATED')}
                        >
                          <CheckCircle size={14} /> Confirm Scar
                        </button>
                        <button 
                          className="btn btn-secondary" 
                          style={{ fontSize: '0.75rem', padding: '6px 12px' }}
                          onClick={() => handleVerify(c.candidate_id, 'FALSE_POSITIVE')}
                        >
                          <XCircle size={14} /> False Positive
                        </button>
                      </>
                    ) : (
                      <span style={{ fontSize: '0.8rem', color: c.status === 'VALIDATED' ? '#10b981' : '#f43f5e', fontWeight: 600 }}>
                        Status: {c.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
