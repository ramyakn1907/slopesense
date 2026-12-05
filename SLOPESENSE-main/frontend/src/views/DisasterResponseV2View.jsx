import React, { useEffect, useState } from 'react';
import { Bell, Navigation, Users, KeyRound, ShieldCheck } from 'lucide-react';
import { api, setAuthToken, getAuthToken } from '../api';
import CitizenReportingView from './CitizenReportingView';

export default function DisasterResponseV2View({ selectedState }) {
  const [subTab, setSubTab] = useState('alerts');
  const [alerts, setAlerts] = useState([]);
  const [user, setUser] = useState(null);
  const [loginForm, setLoginForm] = useState({ username: 'officer', password: '' });
  const [authMsg, setAuthMsg] = useState('');

  // Route planner state
  const [routeReq, setRouteReq] = useState({
    origin_lat: 27.2356,
    origin_lon: 88.4983,
    dest_lat: 27.3297,
    dest_lon: 88.6122,
    avoid_hazards: true,
  });
  const [routeRes, setRouteRes] = useState(null);

  const loadAlerts = () => {
    api.getNationalAlerts().then((r) => setAlerts(r.alerts || [])).catch(() => {});
  };

  useEffect(() => {
    loadAlerts();
    if (getAuthToken()) {
      api.getMeV2().then((r) => setUser(r.user)).catch(() => setAuthToken(''));
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthMsg('');
    try {
      const res = await api.loginV2(loginForm.username, loginForm.password);
      setAuthToken(res.access_token);
      setUser(res.user);
      setAuthMsg(`Authenticated as ${res.user.full_name} (${res.user.role})`);
    } catch (err) {
      setAuthMsg(err.message);
    }
  };

  const handleAlertAction = async (alertId, action) => {
    setAuthMsg('');
    try {
      if (action === 'review') await api.reviewAlertV2(alertId);
      if (action === 'issue') await api.issueAlertV2(alertId);
      if (action === 'ack') await api.acknowledgeAlertV2(alertId);
      if (action === 'resolve') await api.resolveAlertV2(alertId, 'Resolved via Disaster Response Command Centre');
      loadAlerts();
    } catch (err) {
      setAuthMsg(err.message);
    }
  };

  const runRoute = async (e) => {
    e.preventDefault();
    try {
      const res = await api.planRoute({
        origin_lat: Number(routeReq.origin_lat),
        origin_lon: Number(routeReq.origin_lon),
        dest_lat: Number(routeReq.dest_lat),
        dest_lon: Number(routeReq.dest_lon),
        avoid_hazards: routeReq.avoid_hazards,
      });
      setRouteRes(res);
    } catch (err) {
      setRouteRes({ route_found: false, reason: err.message });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* JWT Auth Bar */}
      <div className="ss2-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem' }}>
          {user ? <ShieldCheck size={16} color="#10b981" /> : <KeyRound size={16} color="#f59e0b" />}
          {user ? (
            <span>Signed in: <strong>{user.full_name}</strong> (<code>{user.role}</code>)</span>
          ) : (
            <span>Official warning issuance requires JWT authentication (<code>officer</code> / <code>engineer</code>).</span>
          )}
        </div>
        {!user ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <input className="ss2-input" style={{ width: 110 }} placeholder="Username" value={loginForm.username} onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })} />
            <input className="ss2-input" style={{ width: 150 }} type="password" placeholder="Password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} />
            <button type="submit" className="ss2-btn">Sign In</button>
          </form>
        ) : (
          <button type="button" className="ss2-btn ss2-btn-secondary" onClick={() => { setAuthToken(''); setUser(null); }}>
            Sign Out
          </button>
        )}
      </div>

      {authMsg && <div className="ss2-card" style={{ fontSize: '0.8rem', color: '#fde68a' }}>{authMsg}</div>}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <button type="button" className={`ss2-btn ${subTab === 'alerts' ? '' : 'ss2-btn-secondary'}`} onClick={() => setSubTab('alerts')}>
          <Bell size={14} /> Alerts & Official Warnings ({alerts.length})
        </button>
        <button type="button" className={`ss2-btn ${subTab === 'routing' ? '' : 'ss2-btn-secondary'}`} onClick={() => setSubTab('routing')}>
          <Navigation size={14} /> Topological Road Routing
        </button>
        <button type="button" className={`ss2-btn ${subTab === 'citizen' ? '' : 'ss2-btn-secondary'}`} onClick={() => setSubTab('citizen')}>
          <Users size={14} /> Citizen Reports & Field Ops
        </button>
      </div>

      {subTab === 'alerts' && (
        <div className="ss2-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          {alerts.map((a) => (
            <div key={a.alert_id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', padding: '0.7rem', borderRadius: 8, background: 'rgba(15,23,42,0.75)', border: '1px solid var(--border-subtle)', fontSize: '0.8rem' }}>
              <div>
                <strong>{a.location_name}</strong> ({a.alert_id})
                <div style={{ color: 'var(--text-muted)', fontSize: '0.73rem' }}>
                  Tier: <b>{a.alert_tier}</b> • Workflow: <b>{a.workflow_status}</b> • Severity: <b>{a.severity}</b>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {a.workflow_status === 'DRAFT' && (
                  <button type="button" className="ss2-btn" style={{ padding: '0.28rem 0.6rem', fontSize: '0.74rem' }} onClick={() => handleAlertAction(a.alert_id, 'review')}>Review</button>
                )}
                {a.workflow_status === 'REVIEWED' && (
                  <button type="button" className="ss2-btn" style={{ padding: '0.28rem 0.6rem', fontSize: '0.74rem' }} onClick={() => handleAlertAction(a.alert_id, 'issue')}>Issue Official Warning</button>
                )}
                {a.workflow_status === 'ISSUED' && (
                  <button type="button" className="ss2-btn ss2-btn-secondary" style={{ padding: '0.28rem 0.6rem', fontSize: '0.74rem' }} onClick={() => handleAlertAction(a.alert_id, 'ack')}>Acknowledge</button>
                )}
                {a.workflow_status !== 'RESOLVED' && (
                  <button type="button" className="ss2-btn ss2-btn-secondary" style={{ padding: '0.28rem 0.6rem', fontSize: '0.74rem' }} onClick={() => handleAlertAction(a.alert_id, 'resolve')}>Resolve</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'routing' && (
        <div className="ss2-grid-2">
          <form className="ss2-card" onSubmit={runRoute} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.8rem' }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem' }}>India-Wide Dijkstra Road Routing</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <label>Origin Lat <input className="ss2-input" type="number" step="0.0001" value={routeReq.origin_lat} onChange={(e) => setRouteReq({ ...routeReq, origin_lat: e.target.value })} /></label>
              <label>Origin Lon <input className="ss2-input" type="number" step="0.0001" value={routeReq.origin_lon} onChange={(e) => setRouteReq({ ...routeReq, origin_lon: e.target.value })} /></label>
              <label>Dest Lat <input className="ss2-input" type="number" step="0.0001" value={routeReq.dest_lat} onChange={(e) => setRouteReq({ ...routeReq, dest_lat: e.target.value })} /></label>
              <label>Dest Lon <input className="ss2-input" type="number" step="0.0001" value={routeReq.dest_lon} onChange={(e) => setRouteReq({ ...routeReq, dest_lon: e.target.value })} /></label>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="checkbox" checked={routeReq.avoid_hazards} onChange={(e) => setRouteReq({ ...routeReq, avoid_hazards: e.target.checked })} />
              Penalize active hazard corridors
            </label>
            <button type="submit" className="ss2-btn">Compute Shortest Safe Route</button>
          </form>

          <div className="ss2-card" style={{ fontSize: '0.82rem' }}>
            <h3 style={{ margin: '0 0 0.65rem', fontSize: '0.95rem' }}>Route Result</h3>
            {routeRes ? (
              routeRes.route_found ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div><strong>Distance:</strong> {routeRes.distance_km} km</div>
                  <div><strong>Estimated Travel Time:</strong> {routeRes.estimated_minutes} min</div>
                  <div><strong>Hazards Avoided:</strong> {routeRes.hazards_avoided ?? 0}</div>
                  <div><strong>Path Nodes:</strong> {routeRes.coordinates?.length ?? 0}</div>
                </div>
              ) : (
                <div style={{ color: '#fbbf24' }}>{routeRes.reason}</div>
              )
            ) : (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Enter origin and destination coordinates to compute real OSM Dijkstra routing.</p>
            )}
          </div>
        </div>
      )}

      {subTab === 'citizen' && <CitizenReportingView selectedState={selectedState} />}
    </div>
  );
}
