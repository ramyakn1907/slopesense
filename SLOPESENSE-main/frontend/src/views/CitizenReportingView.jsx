import React, { useState, useEffect } from 'react';
import { 
  Users, Camera, CheckCircle, AlertTriangle, Clock, 
  MapPin, ShieldCheck, FileText, Send, ChevronRight, X,
  Navigation, Eye, ShieldAlert, Check, RefreshCw
} from 'lucide-react';
import { api } from '../api';

const HAZARD_CATEGORIES = [
  "Suspected landslide",
  "Slope crack or ground movement",
  "Road blockage",
  "Rockfall",
  "Other hazard"
];

const SIKKIM_PRESETS = [
  { name: "Singtam NH-10 KM 44 (East Sikkim)", lat: 27.2356, lon: 88.4983 },
  { name: "Namchi Assangthang Ridge (South Sikkim)", lat: 27.1664, lon: 88.3558 },
  { name: "Melli Gorge Teesta Flank (South Sikkim)", lat: 27.0912, lon: 88.4521 },
  { name: "Gangtok Bypass Corridor (East Sikkim)", lat: 27.3297, lon: 88.6122 },
  { name: "Ravangla Legship Link (South Sikkim)", lat: 27.3051, lon: 88.3630 },
  { name: "Mangan Highway Zone (North Sikkim)", lat: 27.5020, lon: 88.5280 }
];

export default function CitizenReportingView() {
  const [reports, setReports] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [activeTab, setActiveTab] = useState('SUBMIT'); // 'SUBMIT' | 'QUEUE' | 'INSPECTIONS'
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatus, setGpsStatus] = useState(null);

  // Review confirmation modal
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null); // File object
  const [photoPreview, setPhotoPreview] = useState(null);
  const [expandedPhotoUrl, setExpandedPhotoUrl] = useState(null);

  // Authorized reviewer role state
  const [authorizedRole, setAuthorizedRole] = useState("duty_engineer"); // "duty_engineer" | "authorized_officer" | "public_user"
  const [reviewerNotes, setReviewerNotes] = useState({});
  const [inspEdits, setInspEdits] = useState({});

  // Submission form state
  const [form, setForm] = useState({
    category: "Suspected landslide",
    description: "",
    latitude: 27.2356,
    longitude: 88.4983,
    location_name: "Singtam NH-10 KM 44 (East Sikkim)",
    observation_time: new Date().toISOString().substring(0, 16),
    reporter_name: "",
    reporter_contact: ""
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [rRes, iRes] = await Promise.all([
        api.getCitizenReports(),
        api.getInspections()
      ]);
      setReports(rRes.reports || []);
      setInspections(iRes.inspections || []);
    } catch (e) {
      console.error("Error loading citizen reports:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle GPS location capture
  const handleGpsCapture = () => {
    if (!navigator.geolocation) {
      setGpsStatus({ type: 'error', message: 'Geolocation is not supported by your browser.' });
      return;
    }
    setGpsLoading(true);
    setGpsStatus({ type: 'info', message: 'Acquiring satellite GPS fix...' });

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(5));
        const lon = parseFloat(pos.coords.longitude.toFixed(5));
        setForm(prev => ({
          ...prev,
          latitude: lat,
          longitude: lon,
          location_name: prev.location_name || `GPS Pin (${lat}, ${lon})`
        }));
        setGpsLoading(false);
        setGpsStatus({
          type: 'success',
          message: `GPS Captured: (${lat}, ${lon}) ±${Math.round(pos.coords.accuracy)}m accuracy`
        });
      },
      (err) => {
        setGpsLoading(false);
        let msg = 'GPS acquisition failed.';
        if (err.code === 1) msg = 'Location access denied by user or browser permissions.';
        else if (err.code === 2) msg = 'GPS position unavailable. Please check location settings.';
        else if (err.code === 3) msg = 'GPS request timed out.';
        setGpsStatus({ type: 'error', message: msg });
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Handle Photo selection & preview
  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("Selected photo exceeds the 5 MB maximum allowed size.");
      return;
    }

    const validExts = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validExts.includes(file.type)) {
      alert("Unsupported file format. Please upload a JPG, PNG, or WebP image.");
      return;
    }

    setSelectedPhoto(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    setSelectedPhoto(null);
    setPhotoPreview(null);
  };

  const handlePresetSelect = (preset) => {
    setForm(prev => ({
      ...prev,
      location_name: preset.name,
      latitude: preset.lat,
      longitude: preset.lon
    }));
  };

  // Pre-submission review prompt
  const handlePreSubmit = (e) => {
    e.preventDefault();
    if (!form.description || form.description.length < 10) {
      alert("Please provide a detailed observation description (minimum 10 characters).");
      return;
    }
    if (!form.location_name) {
      alert("Please provide a landmark, road name, or village location name.");
      return;
    }
    setShowConfirmModal(true);
  };

  // Final confirmed submission
  const handleConfirmedSubmit = async () => {
    setShowConfirmModal(false);
    setLoading(true);
    try {
      let photoFilename = null;
      let photoUrl = null;

      if (selectedPhoto) {
        const uploadRes = await api.uploadCitizenPhoto(selectedPhoto);
        photoFilename = uploadRes.photo_filename;
        photoUrl = uploadRes.photo_url;
      }

      const payload = {
        category: form.category,
        description: form.description,
        latitude: parseFloat(form.latitude),
        longitude: parseFloat(form.longitude),
        location_name: form.location_name,
        observation_time: form.observation_time,
        photo_filename: photoFilename,
        photo_url: photoUrl,
        reporter_name: form.reporter_name || "Community Observer",
        reporter_contact: form.reporter_contact || null
      };

      const res = await api.submitCitizenReport(payload);
      alert(`Report ${res.report_id} successfully submitted to the field verification queue!`);
      
      // Reset form
      setForm({
        category: "Suspected landslide",
        description: "",
        latitude: 27.2356,
        longitude: 88.4983,
        location_name: "Singtam NH-10 KM 44 (East Sikkim)",
        observation_time: new Date().toISOString().substring(0, 16),
        reporter_name: "",
        reporter_contact: ""
      });
      setSelectedPhoto(null);
      setPhotoPreview(null);
      setGpsStatus(null);
      
      await loadData();
      setActiveTab('QUEUE');
    } catch (err) {
      alert("Submission error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Review & Verification action with role check
  const handleReviewAction = async (reportId, newStatus) => {
    let notes = reviewerNotes[reportId]?.trim();
    if (!notes) {
      if (newStatus === 'VERIFIED') notes = "Field observation verified and confirmed by geotechnical review.";
      else if (newStatus === 'REJECTED') notes = "Field report reviewed; conditions not substantiated by geotechnical evaluation.";
      else notes = "Status transitioned to Under Review for prioritized inspection dispatch.";
    }

    try {
      const res = await api.reviewCitizenReport(
        reportId,
        {
          status: newStatus,
          reviewer_notes: notes,
          verified_by: authorizedRole === 'authorized_officer' ? "Divisional Disaster Officer" : "Duty Geotechnical Engineer"
        },
        authorizedRole
      );
      alert(`Report ${reportId} successfully updated to ${res.status}.`);
      setReviewerNotes(prev => ({ ...prev, [reportId]: '' }));
      await loadData();
    } catch (err) {
      alert("Review action failed: " + err.message);
    }
  };

  const handleUpdateInspection = async (inspId) => {
    if (authorizedRole === "public_user") {
      alert("Unauthorized: You must switch to 'Duty Engineer' or 'State Disaster Officer' to update field inspections.");
      return;
    }
    const edit = inspEdits[inspId] || {};
    const existing = inspections.find(i => i.inspection_id === inspId);
    try {
      await api.updateInspection(
        inspId,
        {
          status: edit.status || existing?.status || "SCHEDULED",
          assigned_to: edit.assigned_to !== undefined ? edit.assigned_to : existing?.assigned_to,
          findings: edit.findings !== undefined ? edit.findings : existing?.findings,
          actor_name: authorizedRole === "duty_engineer" ? "Duty Engineer" : "State Disaster Officer"
        },
        authorizedRole
      );
      alert(`Inspection ${inspId} updated successfully.`);
      await loadData();
    } catch (err) {
      alert("Failed to update inspection: " + err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span className="badge badge-low">
              <Users size={12} /> Community Observation & Field Ops
            </span>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Grassroots Early Warning & Verification</span>
          </div>
          <h1 style={{ fontSize: '1.9rem', color: '#f8fafc', fontWeight: 800 }}>Citizen Hazard Reporting & Verification</h1>
          <p style={{ color: '#94a3b8', fontSize: '0.92rem', marginTop: 4 }}>
            Report slope instability, GPS-tagged tension cracks, or rockfalls. Authorized engineers verify observations before GIS integration.
          </p>
        </div>

        {/* Authorized Officer Role Switcher */}
        <div className="glass-panel" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldCheck size={16} color="#10b981" />
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Reviewer Role:</span>
          <select 
            className="form-select"
            style={{ padding: '4px 10px', fontSize: '0.8rem' }}
            value={authorizedRole}
            onChange={(e) => setAuthorizedRole(e.target.value)}
          >
            <option value="duty_engineer">Duty Engineer (Authorized)</option>
            <option value="authorized_officer">State Disaster Officer (Authorized)</option>
            <option value="public_user">Public Observer (Read-Only)</option>
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 12, borderBottom: '1px solid var(--border-card)', paddingBottom: 12 }}>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'SUBMIT' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: activeTab === 'SUBMIT' ? '#10b981' : '#94a3b8',
            border: activeTab === 'SUBMIT' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('SUBMIT')}
        >
          <Camera size={14} style={{ marginRight: 6 }} /> Report a Hazard
        </button>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'QUEUE' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: activeTab === 'QUEUE' ? '#10b981' : '#94a3b8',
            border: activeTab === 'QUEUE' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('QUEUE')}
        >
          <FileText size={14} style={{ marginRight: 6 }} /> Report History & Review ({reports.length})
        </button>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'INSPECTIONS' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: activeTab === 'INSPECTIONS' ? '#10b981' : '#94a3b8',
            border: activeTab === 'INSPECTIONS' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('INSPECTIONS')}
        >
          <AlertTriangle size={14} style={{ marginRight: 6 }} /> Priority Inspection Queue ({inspections.length})
        </button>
      </div>

      {/* TAB 1: SUBMISSION FORM */}
      {activeTab === 'SUBMIT' && (
        <div className="glass-panel" style={{ padding: 28, maxWidth: 880 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', color: '#f8fafc', fontWeight: 700 }}>Hazard Incident Report Form</h2>
              <p style={{ fontSize: '0.84rem', color: '#94a3b8', marginTop: 2 }}>
                Submissions are held as unverified field observations until reviewed by a duty engineer.
              </p>
            </div>
            <span className="badge badge-low">Step 1 of 2: Entry</span>
          </div>

          <form onSubmit={handlePreSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Category & Observation Time */}
            <div className="grid-2">
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6, fontWeight: 600 }}>
                  Hazard Category *
                </label>
                <select 
                  className="form-select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {HAZARD_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6, fontWeight: 600 }}>
                  Observation Date & Time *
                </label>
                <input 
                  type="datetime-local" 
                  className="form-input" 
                  value={form.observation_time}
                  onChange={(e) => setForm({ ...form, observation_time: e.target.value })}
                />
              </div>
            </div>

            {/* Location & Quick Presets */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600 }}>
                  Location Name / Landmark / Highway KM *
                </label>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Select preset or type custom</span>
              </div>
              <input 
                type="text" 
                className="form-input" 
                placeholder="e.g. NH-10 KM 44, 2km before Singtam bridge"
                value={form.location_name}
                onChange={(e) => setForm({ ...form, location_name: e.target.value })}
              />

              {/* Quick Preset Buttons */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                {SIKKIM_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handlePresetSelect(p)}
                    style={{
                      background: form.location_name === p.name ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                      color: form.location_name === p.name ? '#10b981' : '#cbd5e1',
                      border: form.location_name === p.name ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255, 255, 255, 0.08)',
                      borderRadius: 6,
                      padding: '4px 9px',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    📍 {p.name.split(" (")[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* GPS & Coordinate Capture */}
            <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: 16, borderRadius: 10, border: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <MapPin size={16} color="#38bdf8" />
                  <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#f8fafc' }}>Geographic Coordinates (WGS84)</span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ fontSize: '0.78rem', padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6 }}
                  onClick={handleGpsCapture}
                  disabled={gpsLoading}
                >
                  <Navigation size={13} color="#38bdf8" />
                  {gpsLoading ? "Acquiring GPS..." : "Capture Device GPS"}
                </button>
              </div>

              {gpsStatus && (
                <div style={{
                  marginBottom: 12,
                  padding: '8px 12px',
                  borderRadius: 6,
                  fontSize: '0.78rem',
                  background: gpsStatus.type === 'error' ? 'rgba(239, 68, 68, 0.15)' : gpsStatus.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(56, 189, 248, 0.15)',
                  color: gpsStatus.type === 'error' ? '#f87171' : gpsStatus.type === 'success' ? '#34d399' : '#38bdf8'
                }}>
                  {gpsStatus.message}
                </div>
              )}

              <div className="grid-2">
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: 4 }}>Latitude (27.05°N – 27.55°N)</label>
                  <input 
                    type="number" step="0.0001" className="form-input" 
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: 4 }}>Longitude (88.06°E – 88.89°E)</label>
                  <input 
                    type="number" step="0.0001" className="form-input" 
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>
            </div>

            {/* Photo Attachment with Preview */}
            <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: 16, borderRadius: 10, border: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Camera size={16} color="#10b981" />
                <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#f8fafc' }}>Photo Attachment (Evidence Verification)</span>
              </div>
              <p style={{ fontSize: '0.78rem', color: '#94a3b8', marginBottom: 12 }}>
                Attach field photo of scarp, tensile cracks, or mud accumulation (Allowed: JPG, PNG, WebP; Max: 5 MB).
              </p>

              {!photoPreview ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label className="btn btn-secondary" style={{ cursor: 'pointer', fontSize: '0.82rem', padding: '8px 16px' }}>
                    Choose Photo File
                    <input 
                      type="file" 
                      accept=".jpg,.jpeg,.png,.webp"
                      style={{ display: 'none' }}
                      onChange={handlePhotoSelect}
                    />
                  </label>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>No file selected</span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <img 
                    src={photoPreview} 
                    alt="Field hazard preview" 
                    style={{ width: 90, height: 70, objectFit: 'cover', borderRadius: 8, border: '1px solid rgba(255,255,255,0.2)' }} 
                  />
                  <div>
                    <div style={{ fontSize: '0.82rem', color: '#f8fafc', fontWeight: 600 }}>{selectedPhoto?.name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{(selectedPhoto?.size / (1024 * 1024)).toFixed(2)} MB • Ready for safe upload</div>
                    <button 
                      type="button" 
                      onClick={removePhoto} 
                      style={{ background: 'transparent', border: 'none', color: '#f87171', fontSize: '0.78rem', cursor: 'pointer', padding: 0, marginTop: 4 }}
                    >
                      Remove photo
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Description */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6, fontWeight: 600 }}>
                Detailed Observation Description *
              </label>
              <textarea 
                className="form-textarea" 
                rows="4"
                placeholder="Describe visible ground cracks (length/width), rock debris volume on road, leaning trees, muddy discharge from weep-holes, or active toe erosion..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            {/* Reporter Contact */}
            <div className="grid-2">
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Observer Name (Optional)</label>
                <input 
                  type="text" className="form-input" placeholder="e.g. Tenzing Lepcha"
                  value={form.reporter_name}
                  onChange={(e) => setForm({ ...form, reporter_name: e.target.value })}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: '#94a3b8', marginBottom: 6 }}>Phone / Contact (Optional)</label>
                <input 
                  type="text" className="form-input" placeholder="+91 XXXXX XXXXX"
                  value={form.reporter_contact}
                  onChange={(e) => setForm({ ...form, reporter_contact: e.target.value })}
                />
              </div>
            </div>

            {/* Submit Trigger */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                You will review the captured details before final transmission.
              </span>
              <button type="submit" className="btn btn-primary" style={{ padding: '12px 24px' }}>
                <Eye size={15} style={{ marginRight: 6 }} /> Review Before Submission
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CONFIRMATION / PREVIEW MODAL */}
      {showConfirmModal && (
        <div className="modal-overlay" style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: 20
        }}>
          <div className="glass-panel modal-content" style={{ width: '100%', maxWidth: 580, padding: 28, border: '1px solid rgba(16, 185, 129, 0.4)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={20} color="#10b981" />
                <h3 style={{ fontSize: '1.2rem', color: '#f8fafc', fontWeight: 700 }}>Confirm Hazard Submission</h3>
              </div>
              <button onClick={() => setShowConfirmModal(false)} style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.85rem' }}>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8 }}>
                <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>Hazard Category</div>
                <div style={{ color: '#f8fafc', fontWeight: 700 }}>{form.category}</div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8 }}>
                <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>Reported Location & Coordinates</div>
                <div style={{ color: '#f8fafc', fontWeight: 600 }}>{form.location_name}</div>
                <div style={{ color: '#38bdf8', fontSize: '0.78rem', fontFamily: 'var(--font-mono)' }}>
                  Latitude: {form.latitude} • Longitude: {form.longitude}
                </div>
              </div>

              <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8 }}>
                <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>Observation Description</div>
                <div style={{ color: '#cbd5e1', lineHeight: 1.4 }}>{form.description}</div>
              </div>

              {photoPreview && (
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: 12, borderRadius: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <img src={photoPreview} alt="Attached hazard" style={{ width: 60, height: 50, objectFit: 'cover', borderRadius: 6 }} />
                  <div>
                    <div style={{ color: '#10b981', fontWeight: 600 }}>Attached Field Photo</div>
                    <div style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{selectedPhoto?.name} ({(selectedPhoto?.size / (1024*1024)).toFixed(2)} MB)</div>
                  </div>
                </div>
              )}

              <div style={{ fontSize: '0.78rem', color: '#eab308', background: 'rgba(234, 179, 8, 0.1)', padding: 10, borderRadius: 6 }}>
                ⚠️ Notice: Unverified reports enter the verification queue and will NOT be represented as confirmed historical events until reviewed by authorized personnel.
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 22 }}>
              <button 
                type="button" 
                className="btn btn-secondary" 
                onClick={() => setShowConfirmModal(false)}
                disabled={loading}
              >
                Back to Edit
              </button>
              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={handleConfirmedSubmit}
                disabled={loading}
              >
                {loading ? "Transmitting..." : "Confirm & Submit Observation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXPANDED PHOTO MODAL (Part 3.3 Full-size Photo Preview) */}
      {expandedPhotoUrl && (
        <div 
          className="modal-overlay"
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
            display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1200, padding: 20
          }} 
          onClick={() => setExpandedPhotoUrl(null)}
        >
          <div 
            className="glass-panel modal-content"
            style={{ 
              position: 'relative', width: '100%', maxWidth: 760, maxHeight: '90vh', padding: 24,
              border: '1px solid rgba(56, 189, 248, 0.4)', display: 'flex', flexDirection: 'column', gap: 14
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h4 style={{ fontSize: '1.1rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                  {typeof expandedPhotoUrl === 'object' ? expandedPhotoUrl.title : 'Field Hazard Photograph'}
                </h4>
                <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 2 }}>
                  {typeof expandedPhotoUrl === 'object' ? `${expandedPhotoUrl.category} • Observer: ${expandedPhotoUrl.reporter || 'Field Observer'}` : 'High-resolution field observation image'}
                </div>
              </div>
              <button 
                onClick={() => setExpandedPhotoUrl(null)} 
                className="btn btn-secondary"
                style={{ padding: '6px 12px', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <X size={16} /> Close Preview
              </button>
            </div>

            <div style={{ textAlign: 'center', background: '#020617', borderRadius: 8, padding: 10, overflow: 'hidden' }}>
              <img 
                src={typeof expandedPhotoUrl === 'object' ? expandedPhotoUrl.url : expandedPhotoUrl} 
                alt="Hazard full view" 
                style={{ maxWidth: '100%', maxHeight: '68vh', objectFit: 'contain', borderRadius: 6 }}
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=800&q=80";
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VERIFICATION QUEUE & REPORT HISTORY */}
      {activeTab === 'QUEUE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ fontSize: '1.2rem', color: '#f8fafc', fontWeight: 700 }}>Field Verification Queue & History</h2>
              <p style={{ fontSize: '0.84rem', color: '#94a3b8' }}>
                Review status lifecycle: SUBMITTED → UNDER_REVIEW → VERIFIED or REJECTED.
              </p>
            </div>
            <button className="btn btn-secondary" onClick={loadData} style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <RefreshCw size={13} /> Refresh Queue
            </button>
          </div>

          {reports.length === 0 ? (
            <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: '#94a3b8' }}>
              No hazard observations in the queue.
            </div>
          ) : (
            reports.map(r => {
              const statusColor = r.status === 'VERIFIED' ? '#10b981' : r.status === 'UNDER_REVIEW' ? '#f59e0b' : r.status === 'REJECTED' ? '#ef4444' : '#38bdf8';
              return (
                <div key={r.report_id} className="glass-panel" style={{ padding: 22, borderLeft: `4px solid ${statusColor}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                        <span className="badge badge-low">{r.category}</span>
                        <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontFamily: 'var(--font-mono)' }}>{r.report_id}</span>
                        <span style={{
                          background: `${statusColor}22`,
                          color: statusColor,
                          border: `1px solid ${statusColor}44`,
                          padding: '2px 8px',
                          borderRadius: 12,
                          fontSize: '0.75rem',
                          fontWeight: 700
                        }}>
                          {r.status}
                        </span>
                      </div>
                      <h3 style={{ fontSize: '1.15rem', color: '#f8fafc', fontWeight: 700 }}>
                        {r.location_name}
                      </h3>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        Observed: {new Date(r.observation_time).toLocaleString()} • Coordinates: ({r.latitude}, {r.longitude})
                      </div>
                    </div>

                    <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      Reporter: <strong style={{ color: '#f8fafc' }}>{r.reporter_name || 'Community Observer'}</strong>
                      {r.reporter_contact && <span> ({r.reporter_contact})</span>}
                    </div>
                  </div>

                  {/* Photo thumbnail if attached */}
                  {(r.photo_url || r.photo_filename) && (
                    <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <img 
                        src={r.photo_url || `/api/citizen-reports/photos/${r.photo_filename}`} 
                        alt="Hazard observation" 
                        style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 6, cursor: 'pointer', border: '1px solid rgba(255,255,255,0.2)' }}
                        onClick={() => setExpandedPhotoUrl({
                          url: r.photo_url || `/api/citizen-reports/photos/${r.photo_filename}`,
                          title: r.location_name,
                          category: r.category,
                          reporter: r.reporter_name
                        })}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=400&q=80";
                        }}
                      />
                      <button 
                        type="button"
                        className="btn btn-secondary"
                        style={{ fontSize: '0.75rem', padding: '5px 10px', display: 'flex', alignItems: 'center', gap: 6 }}
                        onClick={() => setExpandedPhotoUrl({
                          url: r.photo_url || `/api/citizen-reports/photos/${r.photo_filename}`,
                          title: r.location_name,
                          category: r.category,
                          reporter: r.reporter_name
                        })}
                      >
                        <Camera size={13} color="#38bdf8" /> Enlarge Attached Photograph
                      </button>
                    </div>
                  )}

                  <p style={{ fontSize: '0.88rem', color: '#cbd5e1', marginTop: 12, lineHeight: 1.5 }}>
                    {r.description}
                  </p>

                  {/* Review findings banner */}
                  {r.reviewer_notes && (
                    <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: '8px', background: 'rgba(255, 255, 255, 0.03)', fontSize: '0.82rem', color: statusColor }}>
                      <strong>Reviewer Findings:</strong> {r.reviewer_notes} (by {r.verified_by || 'Officer'} on {r.verified_at ? new Date(r.verified_at).toLocaleString() : 'N/A'})
                    </div>
                  )}

                  {/* Audit Trail of review transitions */}
                  {Array.isArray(r.review_history) && r.review_history.length > 0 && (
                    <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 6, background: 'rgba(0,0,0,0.2)', fontSize: '0.75rem', color: '#94a3b8' }}>
                      <span style={{ fontWeight: 600, color: '#cbd5e1' }}>Audit Trail: </span>
                      {r.review_history.map((h, i) => (
                        <span key={i} style={{ display: 'inline-block', marginRight: 10 }}>
                          [{h.transition} by {h.reviewer || h.actor} at {new Date(h.timestamp).toLocaleTimeString()}]
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Authorized Review Controls */}
                  {authorizedRole !== 'public_user' && (
                    <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                      <input 
                        type="text" 
                        className="form-input" 
                        style={{ maxWidth: 360, fontSize: '0.8rem', padding: '6px 10px' }}
                        placeholder="Verification notes (e.g. Scarp measured at 12m, tension crack active)..."
                        value={reviewerNotes[r.report_id] || ''}
                        onChange={(e) => setReviewerNotes({ ...reviewerNotes, [r.report_id]: e.target.value })}
                      />

                      <div style={{ display: 'flex', gap: 8 }}>
                        {r.status !== 'VERIFIED' && (
                          <button 
                            className="btn btn-primary" 
                            style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                            onClick={() => handleReviewAction(r.report_id, 'VERIFIED')}
                          >
                            <CheckCircle size={14} style={{ marginRight: 4 }} /> Verify & Confirm
                          </button>
                        )}
                        {r.status !== 'UNDER_REVIEW' && (
                          <button 
                            className="btn btn-secondary" 
                            style={{ fontSize: '0.78rem', padding: '6px 12px' }}
                            onClick={() => handleReviewAction(r.report_id, 'UNDER_REVIEW')}
                          >
                            Mark Under Review
                          </button>
                        )}
                        {r.status !== 'REJECTED' && (
                          <button 
                            className="btn btn-secondary" 
                            style={{ fontSize: '0.78rem', padding: '6px 12px', color: '#f87171' }}
                            onClick={() => handleReviewAction(r.report_id, 'REJECTED')}
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: INSPECTIONS QUEUE */}
      {activeTab === 'INSPECTIONS' && (
        <div className="glass-panel" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ fontSize: '1.2rem', color: '#f8fafc', fontWeight: 700 }}>Emergency Field Inspection Prioritization Queue</h2>
              <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: 2 }}>
                Authorized engineers assign field response cells and record site findings. Status transitions update database audit logs.
              </p>
            </div>
            <button className="btn btn-secondary" onClick={loadData} style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
              <RefreshCw size={14} /> Refresh Queue
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {inspections.map(insp => {
              const edit = inspEdits[insp.inspection_id] || {};
              const currentStatus = edit.status || insp.status;
              const currentAssigned = edit.assigned_to !== undefined ? edit.assigned_to : insp.assigned_to;
              const currentFindings = edit.findings !== undefined ? edit.findings : (insp.findings || "");

              return (
                <div 
                  key={insp.inspection_id}
                  style={{
                    padding: '18px 20px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span className="badge badge-critical">Rank #{insp.priority_rank}</span>
                        <span className={`badge badge-${insp.priority_level?.toLowerCase() || 'moderate'}`}>{insp.priority_level}</span>
                        <span style={{ fontWeight: 700, fontSize: '1.05rem', color: '#f8fafc' }}>{insp.location_name}</span>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>({insp.slope_id})</span>
                      </div>
                      <div style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>
                        {insp.reasons}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 4 }}>
                        Assigned Cell: <strong style={{ color: '#10b981' }}>{insp.assigned_to || "Unassigned"}</strong> • Hazard Score: {insp.hazard_score}
                      </div>
                    </div>

                    <div>
                      <span className={`badge ${insp.status === 'COMPLETED' ? 'badge-low' : insp.status === 'IN_PROGRESS' ? 'badge-moderate' : 'badge-high'}`}>
                        {insp.status}
                      </span>
                    </div>
                  </div>

                  {/* Interactive Assignment & Findings Controls for Authorized Users */}
                  <div style={{ 
                    padding: '14px 16px', 
                    borderRadius: '8px', 
                    background: 'rgba(15, 23, 42, 0.6)', 
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12
                  }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: 4, fontWeight: 600 }}>
                          ASSIGNED FIELD CELL / OFFICER:
                        </label>
                        <select 
                          className="form-select"
                          style={{ width: '100%', fontSize: '0.8rem', padding: '6px 10px' }}
                          disabled={authorizedRole === 'public_user'}
                          value={currentAssigned}
                          onChange={(e) => setInspEdits(prev => ({
                            ...prev,
                            [insp.inspection_id]: { ...(prev[insp.inspection_id] || {}), assigned_to: e.target.value }
                          }))}
                        >
                          <option value="Sikkim PWD Geotechnical Cell">Sikkim PWD Geotechnical Cell</option>
                          <option value="Singtam Quick Response Cell">Singtam Quick Response Cell</option>
                          <option value="NDRF 2nd Battalion Mountain SAR">NDRF 2nd Battalion Mountain SAR</option>
                          <option value="Namchi District Control Room">Namchi District Control Room</option>
                          <option value="State Disaster Response Cell">State Disaster Response Cell</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: 4, fontWeight: 600 }}>
                          INSPECTION LIFECYCLE STATUS:
                        </label>
                        <select 
                          className="form-select"
                          style={{ width: '100%', fontSize: '0.8rem', padding: '6px 10px' }}
                          disabled={authorizedRole === 'public_user'}
                          value={currentStatus}
                          onChange={(e) => setInspEdits(prev => ({
                            ...prev,
                            [insp.inspection_id]: { ...(prev[insp.inspection_id] || {}), status: e.target.value }
                          }))}
                        >
                          <option value="PENDING">PENDING (Awaiting Dispatch)</option>
                          <option value="SCHEDULED">SCHEDULED (Field Crew En Route)</option>
                          <option value="IN_PROGRESS">IN_PROGRESS (On-Site Soil Testing)</option>
                          <option value="COMPLETED">COMPLETED (Findings Submitted)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', color: '#94a3b8', marginBottom: 4, fontWeight: 600 }}>
                        FIELD FINDINGS & GEOTECHNICAL NOTES:
                      </label>
                      <input 
                        type="text"
                        className="form-input"
                        placeholder="e.g. Scarp displacement 12cm; culvert clear; retaining gabion stable."
                        style={{ width: '100%', fontSize: '0.8rem', padding: '6px 12px' }}
                        disabled={authorizedRole === 'public_user'}
                        value={currentFindings}
                        onChange={(e) => setInspEdits(prev => ({
                          ...prev,
                          [insp.inspection_id]: { ...(prev[insp.inspection_id] || {}), findings: e.target.value }
                        }))}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                        {insp.completed_at ? `Completed at: ${insp.completed_at}` : insp.assigned_at ? `Assigned at: ${insp.assigned_at}` : "Status: Active"}
                      </div>

                      {authorizedRole !== 'public_user' ? (
                        <button 
                          className="btn btn-primary"
                          style={{ fontSize: '0.75rem', padding: '6px 14px' }}
                          onClick={() => handleUpdateInspection(insp.inspection_id)}
                        >
                          Save Inspection Update
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.74rem', color: '#f59e0b' }}>
                          🔒 Read-Only (Switch to Authorized Role above to modify inspection state)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
