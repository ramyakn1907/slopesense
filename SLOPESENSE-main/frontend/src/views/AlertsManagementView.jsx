import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, ShieldAlert, CheckCircle2, ChevronUp, Clock, 
  MapPin, Check, Filter, UserCheck, ShieldCheck, Plus, X,
  FileText, ArrowRight, RefreshCw, Send, CheckCircle, Info
} from 'lucide-react';
import { api } from '../api';

const SIKKIM_SLOPES = [
  { slope_id: "SLOPE_002", name: "Singtam Teesta Basin Cut-Slope", defaultSev: "CRITICAL", defaultScore: 0.90 },
  { slope_id: "SLOPE_003", name: "Melli Gorge Teesta Bridge Flank", defaultSev: "CRITICAL", defaultScore: 0.88 },
  { slope_id: "SLOPE_001", name: "Assangthang Upper Ridge, Namchi", defaultSev: "HIGH", defaultScore: 0.78 },
  { slope_id: "SLOPE_004", name: "Gangtok Bypass Ridge", defaultSev: "MODERATE", defaultScore: 0.54 },
  { slope_id: "SLOPE_005", name: "Ravangla-Legship Road Cut", defaultSev: "HIGH", defaultScore: 0.71 },
  { slope_id: "SLOPE_006", name: "Mangan-Chungthang Highway Link", defaultSev: "HIGH", defaultScore: 0.76 }
];

export default function AlertsManagementView({ onNavigateToSlope }) {
  const [alerts, setAlerts] = useState([]);
  const [activeTab, setActiveTab] = useState('ACTIVE_ISSUED'); // 'ACTIVE_ISSUED' | 'DRAFTS_REVIEW' | 'HISTORY_RESOLVED' | 'CREATE_DRAFT'
  const [filterSeverity, setFilterSeverity] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // Authorized role
  const [officerRole, setOfficerRole] = useState("duty_engineer"); // "duty_engineer" | "authorized_officer" | "public_user"

  // Resolution modal state
  const [resolveTargetId, setResolveTargetId] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [resolverName, setResolverName] = useState("Disaster Management Taskforce");

  // Create Draft state
  const [draftForm, setDraftForm] = useState({
    slope_id: "SLOPE_002",
    location_name: "Singtam Teesta Basin Cut-Slope",
    severity: "WARNING",
    hazard_score: 0.85,
    message: "Critical rainfall accumulation exceeding 200mm/48h detected on steep cut-slope.",
    recommended_action: "Halt heavy vehicles along NH-10, dispatch highway patrol, alert STNM hospital."
  });

  const loadAlerts = async () => {
    try {
      setLoading(true);
      const res = await api.getAlerts(
        filterSeverity === 'ALL' ? null : filterSeverity,
        null,
        true // include_resolved
      );
      setAlerts(res.alerts || []);
    } catch (e) {
      console.error("Error loading alerts:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [filterSeverity]);

  // Workflow actions
  const handleReview = async (alertId) => {
    try {
      await api.reviewAlert(alertId, "Duty Geotechnical Engineer", officerRole);
      alert(`Warning ${alertId} reviewed and moved to UNDER_REVIEW.`);
      await loadAlerts();
    } catch (e) {
      alert("Review action failed: " + e.message);
    }
  };

  const handleIssue = async (alertId) => {
    try {
      const res = await api.issueAlert(alertId, "State Disaster Management Commissioner", officerRole);
      alert(`Warning ${alertId} officially ISSUED.\n\nDelivery status: ${res.delivery_status?.delivery_notice || 'Broadcast active on Command Centre and GIS Map.'}`);
      await loadAlerts();
    } catch (e) {
      alert("Issuance action failed: " + e.message);
    }
  };

  const handleAcknowledge = async (alertId) => {
    try {
      await api.acknowledgeAlert(alertId, "Duty Operations Officer");
      setAlerts(prev => prev.map(a => a.alert_id === alertId ? { ...a, ack_status: 'ACKNOWLEDGED', acknowledged_by: 'Duty Operations Officer' } : a));
    } catch (e) {
      alert("Acknowledge failed: " + e.message);
    }
  };

  const handleEscalate = async (alertId) => {
    try {
      await api.escalateAlert(alertId, officerRole);
      setAlerts(prev => prev.map(a => a.alert_id === alertId ? { ...a, severity: 'CRITICAL' } : a));
      alert(`Warning ${alertId} escalated to CRITICAL.`);
    } catch (e) {
      alert("Escalation failed: " + e.message);
    }
  };

  const handleOpenResolve = (alertId) => {
    setResolveTargetId(alertId);
    setResolutionNotes("");
  };

  const handleConfirmResolve = async () => {
    if (!resolutionNotes || resolutionNotes.length < 5) {
      alert("Please provide resolution notes (e.g., rainfall receded, slope stabilized).");
      return;
    }
    try {
      await api.resolveAlert(resolveTargetId, resolverName, resolutionNotes, officerRole);
      alert(`Warning ${resolveTargetId} resolved.`);
      setResolveTargetId(null);
      await loadAlerts();
    } catch (e) {
      alert("Resolution failed: " + e.message);
    }
  };

  const handleSlopeSelectInDraft = (e) => {
    const sId = e.target.value;
    const s = SIKKIM_SLOPES.find(item => item.slope_id === sId);
    if (s) {
      setDraftForm(prev => ({
        ...prev,
        slope_id: s.slope_id,
        location_name: s.name,
        severity: s.defaultSev === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
        hazard_score: s.defaultScore
      }));
    }
  };

  const handleCreateDraft = async (e) => {
    e.preventDefault();
    try {
      const res = await api.draftAlert(draftForm);
      alert(`Warning draft ${res.alert_id} successfully created and queued for authorized review.`);
      await loadAlerts();
      setActiveTab('DRAFTS_REVIEW');
    } catch (e) {
      alert("Draft creation failed: " + e.message);
    }
  };

  // Filter alerts by tab
  const activeIssuedAlerts = alerts.filter(a => a.workflow_status === 'ISSUED' || !a.workflow_status);
  const draftsAndReview = alerts.filter(a => a.workflow_status === 'DRAFT' || a.workflow_status === 'UNDER_REVIEW');
  const resolvedAlerts = alerts.filter(a => a.workflow_status === 'RESOLVED');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span className="badge badge-critical">
              <ShieldAlert size={12} /> Automated Warning Workflow
            </span>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Risk Assessment → Draft → Review → Issue → Ack → Resolve</span>
          </div>
          <h1 style={{ fontSize: '1.9rem', color: '#f8fafc', fontWeight: 800 }}>Early-Warning Alert Management</h1>
          <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: 4 }}>
            Multi-stage warning lifecycle with authorized role checking, duplicate prevention, and traceable evidence provenance.
          </p>
        </div>

        {/* Role Selector & Refresh */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div className="glass-panel" style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={16} color="#10b981" />
            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Operational Role:</span>
            <select 
              className="form-select"
              style={{ padding: '4px 8px', fontSize: '0.78rem' }}
              value={officerRole}
              onChange={(e) => setOfficerRole(e.target.value)}
            >
              <option value="duty_engineer">Duty Engineer (Reviewer)</option>
              <option value="authorized_officer">State Disaster Officer (Issuer)</option>
              <option value="public_user">Observer (Read-Only)</option>
            </select>
          </div>
          <button className="btn btn-secondary" onClick={loadAlerts} style={{ padding: '8px 12px' }}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 10, borderBottom: '1px solid var(--border-card)', paddingBottom: 10, flexWrap: 'wrap' }}>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'ACTIVE_ISSUED' ? 'rgba(239, 68, 68, 0.15)' : 'transparent',
            color: activeTab === 'ACTIVE_ISSUED' ? '#f87171' : '#94a3b8',
            border: activeTab === 'ACTIVE_ISSUED' ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('ACTIVE_ISSUED')}
        >
          🚨 Officially Issued Warnings ({activeIssuedAlerts.length})
        </button>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'DRAFTS_REVIEW' ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
            color: activeTab === 'DRAFTS_REVIEW' ? '#f59e0b' : '#94a3b8',
            border: activeTab === 'DRAFTS_REVIEW' ? '1px solid rgba(245, 158, 11, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('DRAFTS_REVIEW')}
        >
          📝 Drafts & Under Review ({draftsAndReview.length})
        </button>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'HISTORY_RESOLVED' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: activeTab === 'HISTORY_RESOLVED' ? '#10b981' : '#94a3b8',
            border: activeTab === 'HISTORY_RESOLVED' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('HISTORY_RESOLVED')}
        >
          ✅ Warning History & Resolved ({resolvedAlerts.length})
        </button>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'CREATE_DRAFT' ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
            color: activeTab === 'CREATE_DRAFT' ? '#38bdf8' : '#94a3b8',
            border: activeTab === 'CREATE_DRAFT' ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('CREATE_DRAFT')}
        >
          <Plus size={14} style={{ marginRight: 4 }} /> Create Warning Draft
        </button>
      </div>

      {/* ================= TAB 1: ACTIVE ISSUED WARNINGS ================= */}
      {activeTab === 'ACTIVE_ISSUED' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {activeIssuedAlerts.length === 0 ? (
            <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
              No active issued warnings currently require intervention.
            </div>
          ) : (
            activeIssuedAlerts.map(a => renderAlertCard(a, true))
          )}
        </div>
      )}

      {/* ================= TAB 2: DRAFTS & UNDER REVIEW ================= */}
      {activeTab === 'DRAFTS_REVIEW' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ padding: 14, borderRadius: 8, background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.25)', fontSize: '0.84rem', color: '#fbbf24' }}>
            ℹ️ <strong>Workflow Protocol:</strong> Warning drafts are internal proposals. They must be reviewed by a Duty Engineer and authorized by a State Disaster Officer before being officially broadcast to the public or GIS Command Centre.
          </div>

          {draftsAndReview.length === 0 ? (
            <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
              No pending drafts or warnings currently under review.
            </div>
          ) : (
            draftsAndReview.map(a => renderAlertCard(a, false))
          )}
        </div>
      )}

      {/* ================= TAB 3: WARNING HISTORY & RESOLVED ================= */}
      {activeTab === 'HISTORY_RESOLVED' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {resolvedAlerts.length === 0 ? (
            <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
              No resolved warnings in archive.
            </div>
          ) : (
            resolvedAlerts.map(a => renderAlertCard(a, false))
          )}
        </div>
      )}

      {/* ================= TAB 4: CREATE WARNING DRAFT ================= */}
      {activeTab === 'CREATE_DRAFT' && (
        <div className="glass-panel" style={{ padding: 28, maxWidth: 780 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Plus size={18} color="#38bdf8" />
            <h2 style={{ fontSize: '1.25rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
              Draft New Operational Warning
            </h2>
          </div>
          <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 20 }}>
            Converts an evaluated AI risk corridor into an internal Warning Draft. Duplicate warnings on an already active slope are prevented.
          </p>

          <form onSubmit={handleCreateDraft} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="grid-2">
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Target Monitored Slope *</label>
                <select 
                  className="form-select"
                  value={draftForm.slope_id}
                  onChange={handleSlopeSelectInDraft}
                >
                  {SIKKIM_SLOPES.map(s => (
                    <option key={s.slope_id} value={s.slope_id}>
                      {s.name} ({s.slope_id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Warning Severity Tier *</label>
                <select 
                  className="form-select"
                  value={draftForm.severity}
                  onChange={(e) => setDraftForm({ ...draftForm, severity: e.target.value })}
                >
                  <option value="WATCH">WATCH (Elevated Vigilance)</option>
                  <option value="WARNING">WARNING (High Susceptibility)</option>
                  <option value="CRITICAL">CRITICAL (Imminent Hazard)</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Evaluated Hazard Score (0.0 to 1.0)</label>
              <input 
                type="number" step="0.01" min="0" max="1" 
                className="form-input"
                value={draftForm.hazard_score}
                onChange={(e) => setDraftForm({ ...draftForm, hazard_score: parseFloat(e.target.value) || 0 })}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Warning Message *</label>
              <textarea 
                className="form-textarea" rows="3"
                value={draftForm.message}
                onChange={(e) => setDraftForm({ ...draftForm, message: e.target.value })}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Recommended Operational Action *</label>
              <textarea 
                className="form-textarea" rows="2"
                value={draftForm.recommended_action}
                onChange={(e) => setDraftForm({ ...draftForm, recommended_action: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 10 }}>
              <button type="submit" className="btn btn-primary" style={{ padding: '10px 20px' }}>
                <Send size={15} style={{ marginRight: 6 }} /> Create Internal Warning Draft
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RESOLUTION DIALOG MODAL */}
      {resolveTargetId && (
        <div className="modal-overlay" style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: 20
        }}>
          <div className="glass-panel modal-content" style={{ width: '100%', maxWidth: 520, padding: 26, border: '1px solid rgba(16, 185, 129, 0.4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ fontSize: '1.2rem', color: '#f8fafc', fontWeight: 700 }}>Resolve Warning {resolveTargetId}</h3>
              <button onClick={() => setResolveTargetId(null)} style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginBottom: 14 }}>
              Resolving closes the active hazard alert. Provide field verification notes or reasons for hazard clearance.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: 4 }}>Resolver Authority Name</label>
                <input 
                  type="text" className="form-input"
                  value={resolverName}
                  onChange={(e) => setResolverName(e.target.value)}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: 4 }}>Resolution Findings & Actions Taken *</label>
                <textarea 
                  className="form-textarea" rows="3"
                  placeholder="e.g. 72h rainfall subsided below 40mm; retaining wall drainage cleared; slope stability confirmed."
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button className="btn btn-secondary" onClick={() => setResolveTargetId(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleConfirmResolve}>Confirm Resolution</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // Helper renderer for Alert Cards
  function renderAlertCard(a, isActiveIssued) {
    const isCritical = a.severity === 'CRITICAL';
    const isHigh = a.severity === 'HIGH';
    const isResolved = a.workflow_status === 'RESOLVED';
    const isDraft = a.workflow_status === 'DRAFT';
    const isUnderReview = a.workflow_status === 'UNDER_REVIEW';

    const borderCol = isResolved ? '#10b981' : isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#38bdf8';

    return (
      <div 
        key={a.alert_id} 
        className="glass-panel"
        style={{
          padding: 24,
          borderLeft: `4px solid ${borderCol}`
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
              <span className={`badge badge-${a.severity?.toLowerCase() || 'moderate'}`}>
                {a.severity}
              </span>
              <span style={{ fontSize: '0.82rem', fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>
                {a.alert_id}
              </span>
              <span style={{
                background: isResolved ? 'rgba(16, 185, 129, 0.2)' : isDraft ? 'rgba(56, 189, 248, 0.2)' : isUnderReview ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                color: isResolved ? '#10b981' : isDraft ? '#38bdf8' : isUnderReview ? '#f59e0b' : '#f87171',
                padding: '2px 8px', borderRadius: 10, fontSize: '0.74rem', fontWeight: 700
              }}>
                STATUS: {a.workflow_status || 'ISSUED'}
              </span>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                <Clock size={12} style={{ display: 'inline', marginRight: 4 }} />
                {new Date(a.created_at).toLocaleString()}
              </span>
            </div>

            <h3 style={{ fontSize: '1.25rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
              {a.location_name}
            </h3>

            {a.trigger_factor && (
              <div style={{ fontSize: '0.82rem', color: '#fbbf24', marginTop: 4 }}>
                <strong>Trigger Factor:</strong> {a.trigger_factor}
              </div>
            )}
          </div>

          {/* Acknowledgement Status */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className={`badge ${a.ack_status === 'ACKNOWLEDGED' ? 'badge-low' : 'badge-critical'}`} style={{ fontSize: '0.72rem' }}>
              {a.ack_status || 'UNACKNOWLEDGED'}
            </span>
          </div>
        </div>

        {/* Message & Action items */}
        <div style={{ marginTop: 14, padding: '14px 18px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
          <p style={{ fontSize: '0.9rem', color: '#e2e8f0', lineHeight: 1.5, margin: 0 }}>
            {a.message}
          </p>
          <div style={{ fontSize: '0.84rem', color: '#38bdf8', marginTop: 8 }}>
            <strong>Mandated Protocol:</strong> {a.recommended_action}
          </div>
        </div>

        {/* Supporting Evidence & Sensor Provenance Accordion */}
        <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 8, background: 'rgba(0,0,0,0.25)', fontSize: '0.78rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94a3b8', marginBottom: 4 }}>
            <span><strong>Supporting Evidence:</strong> {Array.isArray(a.evidence_sources) ? a.evidence_sources.join(" • ") : (a.evidence_sources || "Copernicus DEM 30m, Rainfall Gauge RF01, RF Classifier v1.0")}</span>
          </div>
          {a.missing_stale_inputs && (
            <div style={{ color: '#eab308' }}>
              <strong>Unmonitored Data Gaps:</strong> {Array.isArray(a.missing_stale_inputs) ? a.missing_stale_inputs.join(", ") : a.missing_stale_inputs}
            </div>
          )}
        </div>

        {/* Resolution Notes Banner */}
        {isResolved && (
          <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 8, background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', fontSize: '0.82rem', color: '#34d399' }}>
            <strong>Resolved by {a.resolved_by || 'Officer'}:</strong> {a.resolution_notes || 'Hazard conditions subsided.'}
            {a.resolved_at && <span style={{ color: '#94a3b8', fontSize: '0.75rem', marginLeft: 10 }}>({new Date(a.resolved_at).toLocaleString()})</span>}
          </div>
        )}

        {/* Audit Trail Timeline */}
        {Array.isArray(a.audit_trail) && a.audit_trail.length > 0 && (
          <div style={{ marginTop: 10, fontSize: '0.73rem', color: '#64748b' }}>
            <span style={{ fontWeight: 600, color: '#94a3b8' }}>Workflow Audit Log: </span>
            {a.audit_trail.map((log, lIdx) => (
              <span key={lIdx} style={{ marginRight: 10 }}>
                • [{log.action} by {log.actor || 'System'} at {new Date(log.timestamp).toLocaleTimeString()}]
              </span>
            ))}
          </div>
        )}

        {/* Action buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(255, 255, 255, 0.06)', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
            {a.acknowledged_by ? (
              <span><UserCheck size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} /> Acknowledged by: <strong style={{ color: '#f8fafc' }}>{a.acknowledged_by}</strong></span>
            ) : (
              <span style={{ color: '#fb7185' }}>* Awaiting operator acknowledgement</span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {/* Review Action (Draft -> Under Review) */}
            {isDraft && officerRole !== 'public_user' && (
              <button 
                className="btn btn-secondary"
                style={{ fontSize: '0.8rem', padding: '6px 12px', color: '#f59e0b' }}
                onClick={() => handleReview(a.alert_id)}
              >
                Initiate Review
              </button>
            )}

            {/* Issue Action (Under Review / Draft -> Issued) */}
            {(isDraft || isUnderReview) && officerRole !== 'public_user' && (
              <button 
                className="btn btn-primary"
                style={{ fontSize: '0.8rem', padding: '6px 14px' }}
                onClick={() => handleIssue(a.alert_id)}
              >
                <CheckCircle size={14} style={{ marginRight: 4 }} /> Officially Issue Warning
              </button>
            )}

            {/* Acknowledge (Issued -> Acknowledged) */}
            {a.ack_status === 'UNACKNOWLEDGED' && a.workflow_status === 'ISSUED' && (
              <button 
                className="btn btn-primary"
                style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                onClick={() => handleAcknowledge(a.alert_id)}
              >
                <CheckCircle2 size={14} style={{ marginRight: 4 }} /> Acknowledge Alert
              </button>
            )}

            {/* Escalate */}
            {!isResolved && a.severity !== 'CRITICAL' && officerRole !== 'public_user' && (
              <button 
                className="btn btn-danger"
                style={{ fontSize: '0.8rem', padding: '6px 12px' }}
                onClick={() => handleEscalate(a.alert_id)}
              >
                <ChevronUp size={14} style={{ marginRight: 4 }} /> Escalate to Critical
              </button>
            )}

            {/* Resolve */}
            {!isResolved && a.workflow_status === 'ISSUED' && officerRole !== 'public_user' && (
              <button 
                className="btn btn-secondary"
                style={{ fontSize: '0.8rem', padding: '6px 12px', color: '#10b981' }}
                onClick={() => handleOpenResolve(a.alert_id)}
              >
                Resolve Warning
              </button>
            )}

            <button 
              className="btn btn-secondary"
              style={{ fontSize: '0.8rem', padding: '6px 12px' }}
              onClick={() => onNavigateToSlope(a.slope_id)}
            >
              View Digital Twin
            </button>
          </div>
        </div>
      </div>
    );
  }
}
