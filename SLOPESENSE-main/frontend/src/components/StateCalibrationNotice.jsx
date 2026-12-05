import React from 'react';
import { AlertTriangle, Database, Mountain, ArrowRight } from 'lucide-react';

export default function StateCalibrationNotice({ state, onChangeRegion }) {
  if (!state || state.id === 'sikkim') return null;

  return (
    <div className="state-calibration-card" role="alert" style={{
      background: 'rgba(245, 158, 11, 0.08)',
      border: '1px solid rgba(245, 158, 11, 0.35)',
      borderRadius: '12px',
      padding: '18px 20px',
      marginBottom: '20px',
      boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)'
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <div style={{
            background: 'rgba(245, 158, 11, 0.2)',
            color: '#f59e0b',
            padding: 10,
            borderRadius: 8,
            flexShrink: 0
          }}>
            <AlertTriangle size={22} />
          </div>

          <div>
            <div style={{ 
              fontSize: '1.05rem', 
              fontWeight: 800, 
              color: '#f59e0b',
              marginBottom: 6,
              letterSpacing: '-0.01em'
            }}>
              Model Calibration Pending — Data Acquisition Required for {state.name}
            </div>

            <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55, maxWidth: '850px' }}>
              The validated Random Forest risk model is calibrated specifically to Sikkim terrain and weather station networks. 
              To prevent spatial misinformation, automated predictions, hazard scores, and Sikkim-specific slope records are 
              suspended for <strong>{state.name}</strong> pending localized data acquisition and regional model calibration.
            </div>

            <div style={{ 
              display: 'flex', 
              flexWrap: 'wrap', 
              gap: 16, 
              marginTop: 12, 
              fontSize: '0.8rem', 
              color: 'var(--text-dim)' 
            }}>
              <span>Capital: <strong style={{ color: 'var(--text-main)' }}>{state.capital}</strong></span>
              <span>• Terrain: <strong style={{ color: 'var(--text-main)' }}>{state.terrainProfile.split('(')[0]}</strong></span>
              <span>• Annual Rainfall: <strong style={{ color: 'var(--text-main)' }}>{state.annualRainfall.split('(')[0]}</strong></span>
              <span>• Inventory: <strong style={{ color: '#10b981' }}>{state.metrics?.landslides || 'Verified Ingestion'}</strong></span>
              <span>• Model Calibration: <strong style={{ color: '#f59e0b' }}>Pending Local Training</strong></span>
            </div>
          </div>
        </div>

        {onChangeRegion && (
          <button 
            onClick={onChangeRegion}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: 'var(--text-main)',
              padding: '8px 14px',
              borderRadius: '8px',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease'
            }}
          >
            <span>Change Region</span>
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
