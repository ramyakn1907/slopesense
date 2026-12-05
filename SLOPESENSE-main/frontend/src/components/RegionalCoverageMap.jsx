import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import targetStatesGeoJson from '../data/geojson/ne_target_states.json';

const STATE_CENTROIDS = {
  sikkim: { lat: 27.33, lon: 88.61, name: "Sikkim", capital: "Gangtok", status: "OPERATIONAL", statusLabel: "Operational Pilot" },
  meghalaya: { lat: 25.57, lon: 91.88, name: "Meghalaya", capital: "Shillong", status: "CALIBRATION_PENDING", statusLabel: "Calibration Pending" },
  arunachal: { lat: 27.08, lon: 93.60, name: "Arunachal Pradesh", capital: "Itanagar", status: "CALIBRATION_PENDING", statusLabel: "Calibration Pending" }
};

// Regional Bounding Box containing all 3 target states (Sikkim, Meghalaya, Arunachal Pradesh)
const REGIONAL_BOUNDS = [
  [24.8, 87.8], // Southwest (below Meghalaya & West of Sikkim)
  [29.6, 97.5]  // Northeast (above Arunachal & East of Arunachal)
];

export default function RegionalCoverageMap({ selectedStateId, onSelectState, hoveredStateId }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const geoJsonLayerRef = useRef(null);
  const markersLayerRef = useRef(null);

  // 1. Initialize Map Instance Once
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapContainerRef.current._leaflet_id) {
      delete mapContainerRef.current._leaflet_id;
    }
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [26.8, 92.4],
      zoom: 6.5,
      minZoom: 5.5,
      maxZoom: 11,
      zoomControl: false,
      attributionControl: false
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    // Original OpenStreetMap tiles (Keyless, Public, Watermark-Free)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors | Boundaries: <a href="http://datameet.org" target="_blank" rel="noreferrer">DataMeet (CC BY 4.0)</a>'
    }).addTo(map);

    // Fit Regional Bounds so all 3 target states are clearly visible initially
    map.fitBounds(REGIONAL_BOUNDS, { padding: [25, 25] });

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    // Resize Observer & Delayed size invalidation
    requestAnimationFrame(() => map.invalidateSize());
    const timer = setTimeout(() => map.invalidateSize(), 200);

    let ro;
    if (window.ResizeObserver && mapContainerRef.current) {
      ro = new ResizeObserver(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      });
      ro.observe(mapContainerRef.current);
    }

    return () => {
      clearTimeout(timer);
      if (ro) ro.disconnect();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      if (mapContainerRef.current && mapContainerRef.current._leaflet_id) {
        delete mapContainerRef.current._leaflet_id;
      }
    };
  }, []);

  // 2. Update GeoJSON Boundary Styling and Centroid Markers on State Selection / Hover
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Remove existing GeoJSON layer
    if (geoJsonLayerRef.current) {
      map.removeLayer(geoJsonLayerRef.current);
    }

    const getFeatureStyle = (feature) => {
      const stateId = feature.properties?.state_id || 
        (feature.properties?.ST_NM?.toLowerCase().includes('sikkim') ? 'sikkim' : 
         feature.properties?.ST_NM?.toLowerCase().includes('meghalaya') ? 'meghalaya' : 'arunachal');

      const isSelected = stateId === selectedStateId;
      const isHovered = stateId === hoveredStateId;

      let color = '#00e5ff'; // Cyan default
      if (stateId === 'sikkim') color = '#10b981'; // Emerald
      else if (stateId === 'meghalaya') color = '#f59e0b'; // Amber
      else if (stateId === 'arunachal') color = '#38bdf8'; // Sky Blue

      return {
        color: isSelected ? '#ffffff' : color,
        weight: isSelected ? 3.5 : isHovered ? 2.5 : 1.8,
        opacity: isSelected ? 1.0 : 0.85,
        fillColor: color,
        fillOpacity: isSelected ? 0.42 : isHovered ? 0.30 : 0.18,
        dashArray: isSelected ? null : '2, 3'
      };
    };

    const geoLayer = L.geoJSON(targetStatesGeoJson, {
      style: getFeatureStyle,
      onEachFeature: (feature, layer) => {
        const stateId = feature.properties?.state_id || 
          (feature.properties?.ST_NM?.toLowerCase().includes('sikkim') ? 'sikkim' : 
           feature.properties?.ST_NM?.toLowerCase().includes('meghalaya') ? 'meghalaya' : 'arunachal');
        const stateName = feature.properties?.ST_NM || "Northeast State";
        const meta = STATE_CENTROIDS[stateId];

        const popupContent = `
          <div style="font-family: inherit; font-size: 12px; color: #f8fafc; min-width: 180px; padding: 2px;">
            <div style="font-weight: 700; font-size: 14px; color: #38bdf8; margin-bottom: 2px;">${stateName}</div>
            <div style="color: #94a3b8; font-size: 11px;">Capital: <strong style="color: #f8fafc;">${meta?.capital || ''}</strong></div>
            <div style="margin-top: 6px; display: inline-block; padding: 2px 7px; border-radius: 4px; font-weight: 700; font-size: 10px; background: ${meta?.status === 'OPERATIONAL' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)'}; color: ${meta?.status === 'OPERATIONAL' ? '#10b981' : '#f59e0b'}; border: 1px solid ${meta?.status === 'OPERATIONAL' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)'};">
              ${meta?.statusLabel || ''}
            </div>
            <div style="margin-top: 8px; font-size: 10px; color: #00e5ff; font-weight: 600;">
              Click to select and synchronize
            </div>
          </div>
        `;

        layer.bindTooltip(`<strong>${stateName}</strong>: ${meta?.statusLabel || ''}`, {
          sticky: true,
          className: 'leaflet-dark-tooltip',
          direction: 'top'
        });

        layer.bindPopup(popupContent);

        layer.on({
          click: () => {
            if (onSelectState) onSelectState(stateId);
          },
          mouseover: (e) => {
            if (stateId !== selectedStateId) {
              e.target.setStyle({
                weight: 2.8,
                fillOpacity: 0.32
              });
            }
          },
          mouseout: (e) => {
            geoLayer.resetStyle(e.target);
          }
        });
      }
    }).addTo(map);

    geoJsonLayerRef.current = geoLayer;

    // Render Capital & State Centroid Markers
    if (markersLayerRef.current) {
      markersLayerRef.current.clearLayers();
      Object.entries(STATE_CENTROIDS).forEach(([stId, st]) => {
        const isSelected = stId === selectedStateId;
        const pulseClass = st.status === 'OPERATIONAL' ? 'status-dot-pulse' : 'status-dot-pulse-amber';
        const markerHtml = `
          <div style="display: flex; flex-direction: column; align-items: center; cursor: pointer; pointer-events: auto;">
            <div class="${pulseClass}" style="
              width: ${isSelected ? '14px' : '10px'}; 
              height: ${isSelected ? '14px' : '10px'}; 
              border-radius: 50%; 
              background: ${st.status === 'OPERATIONAL' ? '#10b981' : '#f59e0b'}; 
              border: 2px solid #ffffff; 
              margin-right: 0px;
              box-shadow: 0 0 ${isSelected ? '14px' : '8px'} ${st.status === 'OPERATIONAL' ? '#10b981' : '#f59e0b'};
              transition: all 0.2s ease;
            "></div>
            <div style="
              margin-top: 3px; 
              background: rgba(15, 23, 42, 0.92); 
              border: 1px solid ${isSelected ? '#38bdf8' : 'rgba(255,255,255,0.2)'}; 
              padding: 2px 7px; 
              border-radius: 4px; 
              font-size: 10px; 
              font-weight: 700; 
              color: ${isSelected ? '#38bdf8' : '#f8fafc'}; 
              white-space: nowrap;
              letter-spacing: 0.02em;
              box-shadow: 0 4px 10px rgba(0,0,0,0.5);
            ">
              ${st.name.toUpperCase()}
            </div>
          </div>
        `;

        const icon = L.divIcon({
          html: markerHtml,
          className: 'custom-state-cap-marker',
          iconSize: [90, 42],
          iconAnchor: [45, 12]
        });

        const marker = L.marker([st.lat, st.lon], { icon });
        marker.on('click', () => {
          if (onSelectState) onSelectState(stId);
        });
        marker.bindTooltip(`Capital: ${st.capital} (${st.name})`, {
          direction: 'bottom',
          className: 'leaflet-dark-tooltip'
        });
        markersLayerRef.current.addLayer(marker);
      });
    }
  }, [selectedStateId, hoveredStateId, onSelectState]);

  const handleResetRegionalView = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.fitBounds(REGIONAL_BOUNDS, { padding: [25, 25], duration: 0.8 });
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '520px', minHeight: 460 }}>
      <div 
        ref={mapContainerRef} 
        style={{ 
          width: '100%', 
          height: '100%', 
          minHeight: 460, 
          borderRadius: '12px', 
          overflow: 'hidden',
          background: '#090e17'
        }} 
      />

      {/* Map Header Overlay */}
      <div style={{
        position: 'absolute',
        top: 14,
        left: 14,
        zIndex: 500,
        background: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '8px 14px',
        borderRadius: '8px',
        pointerEvents: 'none'
      }}>
        <div style={{ fontSize: '0.72rem', color: '#00e5ff', fontWeight: 700, letterSpacing: '0.04em' }}>
          GENUINE ADMINISTRATIVE BOUNDARIES (DATAMEET)
        </div>
        <div style={{ fontSize: '0.85rem', color: '#f8fafc', fontWeight: 700 }}>
          Sikkim • Meghalaya • Arunachal Pradesh
        </div>
      </div>

      {/* Reset View Button */}
      <button
        onClick={handleResetRegionalView}
        style={{
          position: 'absolute',
          top: 14,
          right: 50,
          zIndex: 500,
          background: 'rgba(15, 23, 42, 0.88)',
          border: '1px solid rgba(56, 189, 248, 0.4)',
          borderRadius: '6px',
          padding: '6px 10px',
          color: '#38bdf8',
          fontSize: '0.72rem',
          fontWeight: 600,
          cursor: 'pointer',
          backdropFilter: 'blur(8px)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          transition: 'all 0.2s ease'
        }}
        title="Reset map camera to display all 3 target states"
      >
        Fit Northeast View
      </button>

      {/* Map Legend */}
      <div style={{
        position: 'absolute',
        bottom: 24,
        left: 14,
        zIndex: 500,
        background: 'rgba(15, 23, 42, 0.88)',
        backdropFilter: 'blur(8px)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        padding: '8px 12px',
        borderRadius: '8px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        fontSize: '0.74rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981' }}></span>
          <span style={{ color: '#cbd5e1' }}>Sikkim: <strong>Operational Pilot</strong></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f59e0b' }}></span>
          <span style={{ color: '#cbd5e1' }}>Meghalaya: <strong>Calibration Pending</strong></span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#38bdf8' }}></span>
          <span style={{ color: '#cbd5e1' }}>Arunachal: <strong>Calibration Pending</strong></span>
        </div>
      </div>
    </div>
  );
}
