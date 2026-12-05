import React, { useState, useRef, useEffect } from 'react';
import { 
  Bot, Send, User, Sparkles, Database, ShieldAlert, 
  HelpCircle, CheckCircle2, CornerDownLeft, MessageSquare,
  Volume2, VolumeX, Play, Pause, Square, AlertTriangle,
  Hospital, PhoneCall, Info, MapPin, RefreshCw, Radio
} from 'lucide-react';
import { api } from '../api';

const QUICK_PROMPTS = [
  "Which monitored locations have the highest estimated risk in Sikkim?",
  "What are the active unacknowledged early-warning alerts?",
  "Which hospitals and emergency facilities are near Singtam corridor?",
  "What was the peak monsoon rainfall recorded at weather stations?",
  "What are the latest citizen field reports?",
  "What are the actual measured model validation metrics?"
];

const MONITORED_CORRIDORS = [
  { id: "SLOPE_002", name: "Singtam Teesta Basin Cut-Slope (East Sikkim)" },
  { id: "SLOPE_003", name: "Melli Gorge Teesta Bridge Flank (South Sikkim)" },
  { id: "SLOPE_001", name: "Assangthang Upper Ridge (Namchi, South Sikkim)" },
  { id: "SLOPE_004", name: "Gangtok Bypass Ridge (East Sikkim)" },
  { id: "SLOPE_005", name: "Ravangla-Legship Road Cut (South Sikkim)" },
  { id: "SLOPE_006", name: "Mangan-Chungthang Highway Link (North Sikkim)" }
];

export default function DisasterCopilotView() {
  const [activeTab, setActiveTab] = useState('COPILOT'); // 'COPILOT' | 'VOICE_GUIDANCE'
  
  // Chat state
  const [messages, setMessages] = useState([
    {
      sender: "bot",
      text: "Hello, I am the SlopeSense Evidence-Based Disaster Copilot for Northeast India. I retrieve verified application records from our 30m Copernicus DEM, 185 Sikkim landslide events, 920 rainfall observations, and OSM infrastructure layers. How can I assist disaster-management operations today?",
      sources: ["SlopeSense Knowledge Base", "Authoritative Northeast India Registry"],
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputQuery, setInputQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesContainerRef = useRef(null);

  // Voice Guidance state (Feature 2)
  const [selectedSlopeId, setSelectedSlopeId] = useState("SLOPE_002");
  const [voiceData, setVoiceData] = useState(null);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);
  const utteranceRef = useRef(null);

  // Check speech synthesis support on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setSpeechSupported(true);
    } else {
      setSpeechSupported(false);
    }
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Load voice guidance when tab or slope changes
  const loadVoiceGuidance = async (slopeId) => {
    setVoiceLoading(true);
    // Cancel any active speech
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setIsPaused(false);
    }

    try {
      const res = await api.getVoiceGuidance({ slope_id: slopeId });
      setVoiceData(res);
    } catch (err) {
      console.error("Error loading voice guidance:", err);
    } finally {
      setVoiceLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'VOICE_GUIDANCE') {
      loadVoiceGuidance(selectedSlopeId);
    }
  }, [activeTab, selectedSlopeId]);

  // Speech Synthesis Controls
  const handlePlayVoice = () => {
    if (!speechSupported || !voiceData?.spoken_script) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(voiceData.spoken_script);
    utterance.rate = speechRate;
    utterance.lang = 'en-US';

    // Try finding an English voice
    const voices = window.speechSynthesis.getVoices();
    const enVoice = voices.find(v => v.lang.startsWith('en')) || voices[0];
    if (enVoice) utterance.voice = enVoice;

    utterance.onstart = () => {
      setIsSpeaking(true);
      setIsPaused(false);
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };
    utterance.onerror = (e) => {
      console.warn("Speech synthesis event:", e);
      setIsSpeaking(false);
      setIsPaused(false);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const handlePauseVoice = () => {
    if (!window.speechSynthesis) return;
    if (isSpeaking && !isPaused) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const handleResumeVoice = () => {
    if (!window.speechSynthesis) return;
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  };

  const handleStopVoice = () => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
  };

  // Copilot send
  const handleSend = async (queryText) => {
    const q = (typeof queryText === 'string' ? queryText : inputQuery).trim();
    if (!q || loading) return;

    const userMsg = {
      sender: "user",
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    
    setMessages(prev => [...prev, userMsg]);
    setInputQuery("");
    setLoading(true);

    try {
      const res = await api.queryCopilot(q);
      const botMsg = {
        sender: "bot",
        text: res.answer || "No response received from disaster intelligence service.",
        sources: res.sources_cited || [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, botMsg]);
    } catch (e) {
      console.error("Copilot error:", e);
      setMessages(prev => [...prev, {
        sender: "bot",
        text: `Unable to query disaster intelligence database: ${e.message || 'Connection error'}. Please verify that the backend server is running.`,
        sources: ["System Error Handler"],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <span className="badge badge-low">
            <Bot size={12} /> AI Disaster Copilot & Emergency Guidance
          </span>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Evidence-Backed Intelligence • Voice Advisory Protocol</span>
        </div>
        <h1 style={{ fontSize: '1.8rem', color: '#f8fafc', fontWeight: 800, margin: 0 }}>
          AI Disaster Operations Copilot
        </h1>
        <p style={{ color: '#94a3b8', fontSize: '0.9rem', marginTop: 4 }}>
          Evidence-grounded operational queries and location-aware English emergency voice evacuation guidance.
        </p>
      </div>

      {/* Subsection Tabs */}
      <div style={{ display: 'flex', gap: 12, borderBottom: '1px solid var(--border-card)', paddingBottom: 10 }}>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'COPILOT' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: activeTab === 'COPILOT' ? '#10b981' : '#94a3b8',
            border: activeTab === 'COPILOT' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('COPILOT')}
        >
          <Bot size={14} style={{ marginRight: 6 }} /> Operations Q&A Copilot
        </button>
        <button 
          className="btn" 
          style={{ 
            background: activeTab === 'VOICE_GUIDANCE' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: activeTab === 'VOICE_GUIDANCE' ? '#10b981' : '#94a3b8',
            border: activeTab === 'VOICE_GUIDANCE' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent'
          }}
          onClick={() => setActiveTab('VOICE_GUIDANCE')}
        >
          <Volume2 size={14} style={{ marginRight: 6 }} /> Emergency Voice Guidance (Feature 2)
        </button>
      </div>

      {/* ================= SECTION 1: COPILOT CHAT ================= */}
      {activeTab === 'COPILOT' && (
        <div className="glass-panel" style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          height: 'calc(100vh - 250px)',
          minHeight: 520,
          overflow: 'hidden'
        }}>
          {/* Messages Scroll Area */}
          <div 
            ref={messagesContainerRef}
            style={{ 
              flex: 1, 
              overflowY: 'auto', 
              padding: '20px 24px', 
              display: 'flex', 
              flexDirection: 'column', 
              gap: 16 
            }}
          >
            {messages.map((m, idx) => (
              <div 
                key={idx}
                style={{
                  display: 'flex',
                  gap: 12,
                  alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '85%'
                }}
              >
                {m.sender === 'bot' && (
                  <div style={{
                    width: 34, height: 34, borderRadius: '50%',
                    background: 'linear-gradient(135deg, #10b981, #06b6d4)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>
                    <Bot size={18} color="#fff" />
                  </div>
                )}

                <div style={{
                  padding: '12px 18px',
                  borderRadius: '14px',
                  background: m.sender === 'user' 
                    ? 'linear-gradient(135deg, #059669, #10b981)' 
                    : 'rgba(255, 255, 255, 0.05)',
                  border: m.sender === 'user' ? 'none' : '1px solid rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontSize: '0.9rem',
                  lineHeight: 1.6
                }}>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>

                  {m.sources && m.sources.length > 0 && (
                    <div style={{ 
                      marginTop: 10, 
                      paddingTop: 8, 
                      borderTop: '1px solid rgba(255, 255, 255, 0.08)', 
                      display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' 
                    }}>
                      <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>SOURCES:</span>
                      {m.sources.map((s, sIdx) => (
                        <span key={sIdx} className="badge badge-low" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  <div style={{ fontSize: '0.68rem', color: m.sender === 'user' ? 'rgba(255,255,255,0.75)' : '#64748b', textAlign: 'right', marginTop: 4 }}>
                    {m.timestamp}
                  </div>
                </div>

                {m.sender === 'user' && (
                  <div style={{
                    width: 34, height: 34, borderRadius: '50%',
                    background: 'rgba(255, 255, 255, 0.1)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>
                    <User size={18} color="#94a3b8" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
                <div style={{
                  width: 34, height: 34, borderRadius: '50%',
                  background: 'linear-gradient(135deg, #10b981, #06b6d4)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                }}>
                  <Bot size={18} color="#fff" />
                </div>
                <div className="badge badge-low" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={12} /> Retrieving verified database context...
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompts Bar */}
          <div style={{ 
            padding: '10px 18px', 
            background: 'rgba(0, 0, 0, 0.25)', 
            borderTop: '1px solid rgba(255, 255, 255, 0.06)', 
            display: 'flex', gap: 8, overflowX: 'auto', flexShrink: 0
          }}>
            {QUICK_PROMPTS.map((qp, idx) => (
              <button 
                key={idx}
                type="button"
                className="btn btn-secondary"
                style={{ fontSize: '0.74rem', padding: '5px 12px', borderRadius: '16px', whiteSpace: 'nowrap', flexShrink: 0 }}
                onClick={() => handleSend(qp)}
              >
                <MessageSquare size={12} style={{ opacity: 0.7 }} />
                <span>{qp}</span>
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSend(); }}
            style={{ 
              padding: '14px 18px', 
              borderTop: '1px solid var(--border-card)', 
              display: 'flex', gap: 12, alignItems: 'center', flexShrink: 0,
              background: 'rgba(11, 17, 30, 0.6)'
            }}
          >
            <input 
              type="text" 
              className="form-input" 
              placeholder="Ask Copilot about risk, alerts, road blockages, hospitals, rainfall, or model metrics..."
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              disabled={loading}
              style={{ flex: 1 }}
            />
            <button 
              type="submit" 
              className="btn btn-primary" 
              disabled={loading || !inputQuery.trim()}
              style={{ height: 42, padding: '0 18px', display: 'flex', alignItems: 'center', gap: 8 }}
            >
              <Send size={15} />
              <span style={{ fontWeight: 600 }}>Send</span>
            </button>
          </form>
        </div>
      )}

      {/* ================= SECTION 2: EMERGENCY VOICE GUIDANCE ================= */}
      {activeTab === 'VOICE_GUIDANCE' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Corridor Selection & Audio Player Control Panel */}
          <div className="glass-panel" style={{ padding: 24, borderLeft: '4px solid #10b981' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <span className="badge badge-low" style={{ marginBottom: 6 }}>
                  <Radio size={12} /> Browser-Native Speech Synthesis
                </span>
                <h2 style={{ fontSize: '1.3rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                  Emergency Evacuation Voice Advisory
                </h2>
                <p style={{ color: '#94a3b8', fontSize: '0.84rem', marginTop: 4 }}>
                  Generates location-aware spoken safety instructions citing verified hazard records, monitored alerts, and nearest healthcare centres.
                </p>
              </div>

              {/* Corridor Selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <MapPin size={16} color="#38bdf8" />
                <select 
                  className="form-select"
                  value={selectedSlopeId}
                  onChange={(e) => setSelectedSlopeId(e.target.value)}
                  style={{ minWidth: 260, fontSize: '0.85rem' }}
                >
                  {MONITORED_CORRIDORS.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Audio Control Bar */}
            <div style={{
              marginTop: 20,
              padding: '16px 20px',
              borderRadius: 12,
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 16
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {!isSpeaking || isPaused ? (
                  <button 
                    className="btn btn-primary" 
                    onClick={isPaused ? handleResumeVoice : handlePlayVoice}
                    disabled={voiceLoading || !voiceData}
                    style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 8 }}
                  >
                    <Play size={16} fill="currentColor" /> {isPaused ? "Resume Speech" : "Play English Voice Guidance"}
                  </button>
                ) : (
                  <button 
                    className="btn btn-secondary" 
                    onClick={handlePauseVoice}
                    style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 8, color: '#f59e0b' }}
                  >
                    <Pause size={16} /> Pause
                  </button>
                )}

                <button 
                  className="btn btn-secondary" 
                  onClick={handleStopVoice}
                  disabled={!isSpeaking && !isPaused}
                  style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 6, color: '#f87171' }}
                >
                  <Square size={14} fill="currentColor" /> Stop
                </button>

                {/* Speech status indication */}
                {isSpeaking && !isPaused && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#10b981', fontSize: '0.82rem', fontWeight: 600 }}>
                    <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#10b981', animation: 'pulse 1.2s infinite' }}></span>
                    Broadcasting Speech...
                  </div>
                )}
                {isPaused && (
                  <div style={{ color: '#f59e0b', fontSize: '0.82rem', fontWeight: 600 }}>
                    Speech Paused
                  </div>
                )}
              </div>

              {/* Speech Speed selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: '#94a3b8' }}>
                <span>Speech Speed:</span>
                {[0.9, 1.0, 1.15].map(rate => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setSpeechRate(rate)}
                    style={{
                      background: speechRate === rate ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.05)',
                      color: speechRate === rate ? '#10b981' : '#94a3b8',
                      border: speechRate === rate ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 6,
                      padding: '3px 8px',
                      fontSize: '0.75rem',
                      cursor: 'pointer'
                    }}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>

            {/* Browser Support Fallback Alert */}
            {!speechSupported && (
              <div style={{
                marginTop: 14,
                padding: '10px 14px',
                borderRadius: 8,
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#f87171',
                fontSize: '0.84rem'
              }}>
                <strong>Notice:</strong> Browser speech synthesis is unavailable on this device or operating environment. The full accessible written transcript and safety instructions are provided below.
              </div>
            )}
          </div>

          {/* Spoken Script & Written Instructions Grid */}
          {voiceData && (
            <div className="grid-2" style={{ alignItems: 'start' }}>
              {/* Spoken Script Transcript */}
              <div className="glass-panel" style={{ padding: 22 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <Volume2 size={16} color="#38bdf8" />
                  <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                    Synthesized Spoken Script Transcript
                  </h3>
                </div>
                <div style={{
                  padding: 16,
                  borderRadius: 10,
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  color: '#e2e8f0',
                  fontSize: '0.88rem',
                  lineHeight: 1.7,
                  fontFamily: 'system-ui, -apple-system, sans-serif'
                }}>
                  "{voiceData.spoken_script}"
                </div>

                <div style={{ marginTop: 14, fontSize: '0.75rem', color: '#64748b' }}>
                  Generated from database records at: {new Date(voiceData.generated_at).toLocaleTimeString()} • Cites verified monitoring data
                </div>
              </div>

              {/* Actionable Life-Safety Protocols */}
              <div className="glass-panel" style={{ padding: 22 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <ShieldAlert size={16} color="#10b981" />
                  <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                    Actionable Safety Protocols
                  </h3>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {voiceData.actionable_protocols?.map((protocol, pIdx) => (
                    <div key={pIdx} style={{
                      display: 'flex', alignItems: 'flex-start', gap: 10,
                      padding: 10, borderRadius: 8, background: 'rgba(16, 185, 129, 0.06)',
                      border: '1px solid rgba(16, 185, 129, 0.15)', fontSize: '0.84rem', color: '#cbd5e1'
                    }}>
                      <CheckCircle2 size={15} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{protocol}</span>
                    </div>
                  ))}
                </div>

                {/* Active Alerts in this corridor */}
                {voiceData.active_warnings?.length > 0 ? (
                  <div style={{ marginTop: 16, padding: 12, borderRadius: 8, background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                    <div style={{ color: '#f87171', fontWeight: 700, fontSize: '0.82rem', marginBottom: 4 }}>
                      ACTIVE EARLY WARNING RECORDED:
                    </div>
                    <div style={{ color: '#fca5a5', fontSize: '0.8rem' }}>
                      {voiceData.active_warnings[0].message}
                    </div>
                  </div>
                ) : (
                  <div style={{ marginTop: 14, fontSize: '0.8rem', color: '#94a3b8' }}>
                    ✅ No gazetted warning currently issued for this specific slope.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Nearest Emergency Facilities & Helplines */}
          {voiceData && (
            <div className="grid-2">
              {/* Nearest Mapped Facilities */}
              <div className="glass-panel" style={{ padding: 22 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <Hospital size={16} color="#38bdf8" />
                  <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                    Nearest Mapped Emergency & Medical Centres
                  </h3>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {voiceData.nearest_emergency_centres?.map((f, fIdx) => (
                    <div key={fIdx} style={{
                      padding: '10px 14px', borderRadius: 8,
                      background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                    }}>
                      <div>
                        <div style={{ fontSize: '0.86rem', color: '#f8fafc', fontWeight: 600 }}>{f.name}</div>
                        <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{f.kind} • Operator: {f.operator || 'Government of Sikkim'}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span className="badge badge-low">{f.distance_km} km away</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Helplines & System Disclosures */}
              <div className="glass-panel" style={{ padding: 22 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <PhoneCall size={16} color="#eab308" />
                  <h3 style={{ fontSize: '1.05rem', color: '#f8fafc', fontWeight: 700, margin: 0 }}>
                    Official Emergency Helplines & Limitations
                  </h3>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                  <div style={{ padding: '8px 12px', borderRadius: 6, background: 'rgba(255,255,255,0.02)', fontSize: '0.82rem', color: '#cbd5e1' }}>
                    📞 <strong>Sikkim State Disaster Management (SSDMA):</strong> 1070 / 1077 (Toll-Free)
                  </div>
                  <div style={{ padding: '8px 12px', borderRadius: 6, background: 'rgba(255,255,255,0.02)', fontSize: '0.82rem', color: '#cbd5e1' }}>
                    🚨 <strong>Police Emergency Dispatch:</strong> 112
                  </div>
                  <div style={{ padding: '8px 12px', borderRadius: 6, background: 'rgba(255,255,255,0.02)', fontSize: '0.82rem', color: '#cbd5e1' }}>
                    🚑 <strong>Medical Ambulance Emergency:</strong> 108
                  </div>
                </div>

                {/* Honest limitations */}
                <div style={{ fontSize: '0.76rem', color: '#94a3b8', lineHeight: 1.5, background: 'rgba(0,0,0,0.25)', padding: 12, borderRadius: 8 }}>
                  <strong>LIMITATION DISCLOSURE:</strong> Real-time road clearance and emergency shelter bed capacities are not centrally confirmed in public spatial layers. This voice guidance is an automated decision-support protocol and does NOT constitute a statutory evacuation mandate from the District Magistrate.
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
