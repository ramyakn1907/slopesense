import React, { useEffect, useRef } from 'react';

export default function GeospatialAtmosphere() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Subtle drifting telemetry nodes (low count for zero CPU overhead)
    const nodeCount = prefersReducedMotion ? 0 : 36;
    const nodes = Array.from({ length: nodeCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      radius: Math.random() * 1.5 + 0.8,
      alpha: Math.random() * 0.25 + 0.1
    }));

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Render drifting data nodes & subtle link filaments
      if (!prefersReducedMotion) {
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          n.x += n.vx;
          n.y += n.vy;

          if (n.x < 0) n.x = width;
          if (n.x > width) n.x = 0;
          if (n.y < 0) n.y = height;
          if (n.y > height) n.y = 0;

          // Dot
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(0, 229, 255, ${n.alpha})`;
          ctx.fill();

          // Connect adjacent nodes with faint filament lines
          for (let j = i + 1; j < nodes.length; j++) {
            const m = nodes[j];
            const dx = m.x - n.x;
            const dy = m.y - n.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 140) {
              const lineAlpha = (1 - dist / 140) * 0.08;
              ctx.beginPath();
              ctx.moveTo(n.x, n.y);
              ctx.lineTo(m.x, m.y);
              ctx.strokeStyle = `rgba(56, 189, 248, ${lineAlpha})`;
              ctx.lineWidth = 0.7;
              ctx.stroke();
            }
          }
        }
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div className="geospatial-atmosphere-root" aria-hidden="true">
      {/* 1. Ambient Moving Aurora Glows */}
      <div className="atmosphere-mesh-gradient" />
      {/* 2. Precision Geospatial Coordinate Grid */}
      <div className="atmosphere-telemetry-grid" />
      {/* 3. Subtle Drifting Constellation / Telemetry Nodes */}
      <canvas ref={canvasRef} className="atmosphere-canvas" />
    </div>
  );
}
