import React, { useEffect, useState } from 'react';
import {
  Globe2, CloudRain, Cpu, Satellite, ShieldAlert, HeartPulse,
  Search, Menu, X, Compass
} from 'lucide-react';
import { api } from './api';
import NationalCommandCentreView from './views/NationalCommandCentreView';
import LiveRiskIntelligenceView from './views/LiveRiskIntelligenceView';
import AIPredictionV2View from './views/AIPredictionV2View';
import SatelliteIntelligenceV2View from './views/SatelliteIntelligenceV2View';
import DisasterResponseV2View from './views/DisasterResponseV2View';
import DataModelHealthV2View from './views/DataModelHealthV2View';

const NAV_ITEMS = [
  { id: 'command', label: 'National Command Centre', icon: Globe2 },
  { id: 'live', label: 'Live Risk Intelligence', icon: CloudRain },
  { id: 'predict', label: 'AI Prediction & Analysis', icon: Cpu },
  { id: 'satellite', label: 'Satellite Intelligence', icon: Satellite },
  { id: 'response', label: 'Disaster Response', icon: ShieldAlert },
  { id: 'health', label: 'Data & Model Health', icon: HeartPulse },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('command');
  const [states, setStates] = useState([]);
  const [selectedStateId, setSelectedStateId] = useState(null);
  const [selectedDistrict, setSelectedDistrict] = useState(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    api.getStatesV2()
      .then((res) => setStates(res.states || []))
      .catch(() => {});
  }, []);

  const selectedState = states.find((s) => s.state_id === selectedStateId) || null;

  const handleSelectState = (stateId) => {
    setSelectedStateId(stateId);
    setSelectedDistrict(null);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = globalSearch.trim().toLowerCase();
    if (!q) return;
    const match = states.find((s) => s.name.toLowerCase().includes(q) || s.capital.toLowerCase().includes(q));
    if (match) {
      handleSelectState(match.state_id);
      setActiveTab('command');
    }
  };

  return (
    <div className="ss2-shell">
      {/* Sidebar */}
      <aside className={`ss2-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="ss2-brand">
          <div className="ss2-brand-badge">
            <Compass size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1rem', letterSpacing: '-0.01em' }}>SlopeSense 2.0</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>National Landslide Intelligence</div>
          </div>
          <button
            type="button"
            className="ss2-mobile-menu-btn ss2-btn ss2-btn-secondary"
            style={{ marginLeft: 'auto', padding: '0.25rem' }}
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="ss2-nav" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`ss2-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ paddingTop: '0.85rem', borderTop: '1px solid var(--border-subtle)', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          <div>Coverage: 28 States + 8 UTs</div>
          <div style={{ marginTop: 2 }}>Model: RF-v2.0 (Sikkim Calibrated)</div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="ss2-main">
        <header className="ss2-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              type="button"
              className="ss2-mobile-menu-btn ss2-btn ss2-btn-secondary"
              style={{ padding: '0.35rem 0.5rem' }}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>
            <h1 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600 }}>
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} color="#64748b" style={{ position: 'absolute', left: 10 }} />
              <input
                className="ss2-input"
                style={{ paddingLeft: 30, width: 220 }}
                placeholder="Search state or capital..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
              />
            </div>
            <span className="ss2-pill ss2-pill-info">
              {selectedState ? selectedState.name : 'All India'}
            </span>
          </form>
        </header>

        <main className="ss2-content">
          {activeTab === 'command' && (
            <NationalCommandCentreView
              states={states}
              selectedState={selectedState}
              selectedDistrict={selectedDistrict}
              onSelectState={handleSelectState}
              onSelectDistrict={setSelectedDistrict}
            />
          )}
          {activeTab === 'live' && (
            <LiveRiskIntelligenceView
              states={states}
              selectedState={selectedState}
              selectedDistrict={selectedDistrict}
              onSelectState={handleSelectState}
              onSelectDistrict={setSelectedDistrict}
            />
          )}
          {activeTab === 'predict' && <AIPredictionV2View selectedState={selectedState} />}
          {activeTab === 'satellite' && <SatelliteIntelligenceV2View selectedState={selectedState} />}
          {activeTab === 'response' && <DisasterResponseV2View selectedState={selectedState} />}
          {activeTab === 'health' && <DataModelHealthV2View />}
        </main>
      </div>
    </div>
  );
}
