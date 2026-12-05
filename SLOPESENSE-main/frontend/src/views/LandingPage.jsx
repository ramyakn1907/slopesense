import React, { useEffect, useRef } from 'react';
import { 
  ShieldAlert, ArrowRight, Activity, CloudRain, 
  Mountain, Satellite, Eye, Compass, AlertTriangle, Layers
} from 'lucide-react';

export default function LandingPage({ onExplore }) {
  const canvasRef = useRef(null);

  // Atmospheric rain & particle canvas animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Reduced motion check
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Raindrop particles
    const rainCount = prefersReducedMotion ? 0 : 70;
    const raindrops = Array.from({ length: rainCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      length: Math.random() * 20 + 10,
      speed: Math.random() * 7 + 4,
      opacity: Math.random() * 0.25 + 0.08
    }));

    // Radar sweep angle
    let sweepAngle = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Subtle radar sweep around top-right or center
      sweepAngle += 0.008;
      const centerX = width * 0.75;
      const centerY = height * 0.35;
      const radarRadius = Math.min(width, height) * 0.45;

      const grad = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, radarRadius);
      grad.addColorStop(0, 'rgba(6, 182, 212, 0.06)');
      grad.addColorStop(0.7, 'rgba(6, 182, 212, 0.02)');
      grad.addColorStop(1, 'rgba(6, 182, 212, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(centerX, centerY, radarRadius, 0, Math.PI * 2);
      ctx.fill();

      // Sweep line
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.15)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(
        centerX + Math.cos(sweepAngle) * radarRadius,
        centerY + Math.sin(sweepAngle) * radarRadius
      );
      ctx.stroke();

      // Concentric range rings
      [0.3, 0.6, 0.9].forEach(factor => {
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.04)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radarRadius * factor, 0, Math.PI * 2);
        ctx.stroke();
      });

      // 2. Animated rain lines
      if (!prefersReducedMotion) {
        ctx.lineWidth = 1.2;
        raindrops.forEach(drop => {
          ctx.strokeStyle = `rgba(147, 197, 253, ${drop.opacity})`;
          ctx.beginPath();
          ctx.moveTo(drop.x, drop.y);
          ctx.lineTo(drop.x - drop.speed * 0.25, drop.y + drop.length);
          ctx.stroke();

          drop.y += drop.speed;
          drop.x -= drop.speed * 0.25;

          if (drop.y > height) {
            drop.y = -drop.length;
            drop.x = Math.random() * width + 50;
          }
        });
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="landing-viewport">
      {/* Dynamic Background Canvas */}
      <canvas ref={canvasRef} className="landing-canvas" />

      {/* Topographic grid overlay */}
      <div className="landing-grid-overlay" />

      {/* Atmospheric Vignette Gradients */}
      <div className="landing-vignette" />

      {/* Header bar */}
      <header className="landing-header">
        <div className="landing-brand-container">
          <div className="landing-logo-badge">
            <ShieldAlert size={24} color="#00e5ff" />
          </div>
          <div>
            <span className="landing-brand-name">SLOPESENSE</span>
            <span className="landing-brand-tag">NORTHEAST INDIA REGIONAL DEFENCE</span>
          </div>
        </div>

        <div className="landing-header-actions">
          <div className="landing-live-status-pill">
            <span className="status-dot-pulse" />
            <span>AI Risk Intelligence Active</span>
          </div>
        </div>
      </header>

      {/* Main Hero Content */}
      <main className="landing-hero-center">
        <div className="landing-badge-container">
          <span className="landing-eyebrow-badge">
            <Mountain size={14} style={{ marginRight: 6 }} />
            EARTH OBSERVATION & GEOTECHNICAL EARLY WARNING
          </span>
        </div>

        <h1 className="landing-main-heading">
          See the Risk. <br />
          <span className="landing-heading-gradient">Understand the Threat.</span> <br />
          Protect Lives.
        </h1>

        <p className="landing-subtitle">
          AI-Powered Landslide Intelligence & Early Warning System
        </p>

        <p className="landing-supporting-text">
          Explore environmental conditions, landslide hazards, and potential impacts across Northeast India.
          Synthesizing high-resolution Copernicus DEM topography, meteorological station networks, 
          and multi-spectral Sentinel Earth observation for civil defence readiness.
        </p>

        {/* Action Button with Subtle Magnetic Hover Effect */}
        <div className="landing-cta-group">
          <button 
            className="landing-primary-btn"
            onClick={onExplore}
            id="btn-explore-slopesense"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left - rect.width / 2;
              const y = e.clientY - rect.top - rect.height / 2;
              e.currentTarget.style.transform = `translate(${x * 0.22}px, ${y * 0.22}px) translateY(-2px)`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = '';
            }}
          >
            <span>EXPLORE SLOPESENSE</span>
            <ArrowRight size={18} className="btn-icon-hover" />
          </button>
        </div>

        {/* Feature Highlights Grid */}
        <div className="landing-metrics-bar">
          <div className="landing-metric-card">
            <div className="metric-icon-wrap" style={{ color: '#00e5ff' }}>
              <Layers size={18} />
            </div>
            <div>
              <div className="metric-val">8 States</div>
              <div className="metric-label">Northeastern Regional Arc</div>
            </div>
          </div>

          <div className="landing-metric-card">
            <div className="metric-icon-wrap" style={{ color: '#10b981' }}>
              <Activity size={18} />
            </div>
            <div>
              <div className="metric-val">ROC-AUC 0.914</div>
              <div className="metric-label">5-Fold Spatial Block Validated</div>
            </div>
          </div>

          <div className="landing-metric-card">
            <div className="metric-icon-wrap" style={{ color: '#f59e0b' }}>
              <CloudRain size={18} />
            </div>
            <div>
              <div className="metric-val">Deterministic IDW</div>
              <div className="metric-label">Monitored Station Precipitation</div>
            </div>
          </div>

          <div className="landing-metric-card">
            <div className="metric-icon-wrap" style={{ color: '#ec4899' }}>
              <Satellite size={18} />
            </div>
            <div>
              <div className="metric-val">30m GLO-30</div>
              <div className="metric-label">Copernicus High-Relief DEM</div>
            </div>
          </div>
        </div>
      </main>

      {/* Disclaimers & Footer */}
      <footer className="landing-footer">
        <div className="landing-disclaimer-text">
          <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 1, color: '#f59e0b' }} />
          <span>
            <strong>Scientific & Civil Defence Notice:</strong> Illustrative mountain terrain visualization and risk estimates. 
            SlopeSense delivers predictive susceptibility intelligence under peak precipitation thresholds. 
            Official statutory evacuation directives remain under the exclusive jurisdiction of State Disaster Management Authorities (SDMA).
          </span>
        </div>
        <div className="landing-copyright">
          SlopeSense Platform v2.2 • Eastern Himalaya & Northeast Regional Mission
        </div>
      </footer>
    </div>
  );
}
