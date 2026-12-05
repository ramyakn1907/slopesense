import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, LocateFixed } from 'lucide-react';
import { api } from '../api';

const RISK_COLORS = {
  CRITICAL: '#ef4444',
  HIGH: '#f97316',
  MODERATE: '#f59e0b',
  LOW: '#10b981',
  HISTORICAL_HOTSPOT: '#38bdf8',
  UNASSESSED: '#334155',
};

export default function IndiaNationalMap({
  selectedState,
  selectedDistrict,
  states = [],
  onSelectState,
  onSelectLocation,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef({
    grid: L.layerGroup(),
    states: L.layerGroup(),
    slopes: L.layerGroup(),
    landslides: L.layerGroup(),
  });

  const [showGrid, setShowGrid] = useState(true);
  const [showSlopes, setShowSlopes] = useState(true);
  const [showLandslides, setShowLandslides] = useState(true);
  const [gridMeta, setGridMeta] = useState({ count: 0, resolution_m: 7500 });

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [22.8, 80.5],
      zoom: 5,
      minZoom: 4,
      maxZoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    layersRef.current.grid.addTo(map);
    layersRef.current.states.addTo(map);
    layersRef.current.slopes.addTo(map);
    layersRef.current.landslides.addTo(map);

    mapRef.current = map;

    const loadViewportGrid = async () => {
      const b = map.getBounds();
      const zoom = map.getZoom();
      const res = zoom >= 10 ? 500 : zoom >= 7 ? 2000 : 7500;
      try {
        const data = await api.getNationalRiskMap({
          min_lat: b.getSouth(),
          max_lat: b.getNorth(),
          min_lon: b.getWest(),
          max_lon: b.getEast(),
          resolution_m: res,
        });
        setGridMeta({ count: data.cell_count, resolution_m: data.resolution_m });
        layersRef.current.grid.clearLayers();
        (data.cells || []).forEach((cell) => {
          const color = RISK_COLORS[cell.risk_category] || RISK_COLORS.UNASSESSED;
          const rect = L.rectangle(cell.bounds, {
            color,
            weight: 0.7,
            fillColor: color,
            fillOpacity: cell.risk_category === 'UNASSESSED' ? 0.12 : 0.36,
          });
          rect.bindPopup(
            `<div style="font-family:sans-serif;font-size:12px;">
              <strong>${cell.state_name || 'India Grid Cell'}</strong><br/>
              Category: <b>${cell.risk_category}</b><br/>
              Status: ${cell.data_status}<br/>
              Historical Events: ${cell.historical_events_in_cell}<br/>
              Resolution: ${cell.resolution_m} m
            </div>`
          );
          rect.on('click', () => {
            if (onSelectLocation) onSelectLocation(cell);
          });
          rect.addTo(layersRef.current.grid);
        });
      } catch {
        // Silent on transient pan
      }
    };

    map.on('moveend', loadViewportGrid);
    loadViewportGrid();

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Toggle layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (showGrid) layersRef.current.grid.addTo(map);
    else map.removeLayer(layersRef.current.grid);
    if (showSlopes) layersRef.current.slopes.addTo(map);
    else map.removeLayer(layersRef.current.slopes);
    if (showLandslides) layersRef.current.landslides.addTo(map);
    else map.removeLayer(layersRef.current.landslides);
  }, [showGrid, showSlopes, showLandslides]);

  // Render state centroids
  useEffect(() => {
    layersRef.current.states.clearLayers();
    states.forEach((st) => {
      const isSelected = selectedState?.state_id === st.state_id;
      const color =
        st.coverage_status === 'VALIDATED_PREDICTION_AVAILABLE'
          ? '#10b981'
          : st.coverage_status === 'HISTORICAL_DATA_AVAILABLE'
          ? '#38bdf8'
          : '#f59e0b';
      const marker = L.circleMarker([st.center_lat, st.center_lon], {
        radius: isSelected ? 9 : 6,
        color: isSelected ? '#ffffff' : color,
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: 0.85,
      });
      marker.bindTooltip(`${st.name} (${st.coverage_status.replace(/_/g, ' ')})`);
      marker.on('click', () => {
        if (onSelectState) onSelectState(st.state_id);
      });
      marker.addTo(layersRef.current.states);
    });
  }, [states, selectedState]);

  // Zoom to selected state or district
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedDistrict) {
      map.flyTo([selectedDistrict.center_lat, selectedDistrict.center_lon], 10, { duration: 0.7 });
    } else if (selectedState) {
      map.fitBounds(
        [
          [selectedState.min_lat, selectedState.min_lon],
          [selectedState.max_lat, selectedState.max_lon],
        ],
        { padding: [24, 24], duration: 0.7 }
      );
    }
  }, [selectedState, selectedDistrict]);

  // Load monitored slopes & historical landslides for selected state (or Sikkim/NE default)
  useEffect(() => {
    const loadOverlayPoints = async () => {
      try {
        const stateFilter = selectedState?.name || null;
        const [slopesRes, lsRes] = await Promise.all([
          api.getSlopes(stateFilter),
          api.getLandslides(120, null, stateFilter),
        ]);

        layersRef.current.slopes.clearLayers();
        (slopesRes.slopes || []).forEach((sl) => {
          const color = RISK_COLORS[sl.hazard_level] || '#38bdf8';
          const m = L.circleMarker([sl.latitude, sl.longitude], {
            radius: 6,
            color: '#fff',
            weight: 1.5,
            fillColor: color,
            fillOpacity: 0.95,
          });
          m.bindPopup(
            `<b>${sl.name}</b> (${sl.slope_id})<br/>${sl.district}, ${sl.state}<br/>Hazard: <b>${sl.hazard_level}</b> (${sl.risk_score})`
          );
          m.addTo(layersRef.current.slopes);
        });

        layersRef.current.landslides.clearLayers();
        (lsRes.events || []).forEach((ev) => {
          const m = L.circleMarker([ev.latitude, ev.longitude], {
            radius: 3.5,
            color: '#f43f5e',
            weight: 1,
            fillColor: '#fb7185',
            fillOpacity: 0.7,
          });
          m.bindPopup(
            `<b>Historical Landslide</b><br/>${ev.state || ''} ${ev.district || ''}<br/>Date: ${ev.event_date || 'Unknown'}<br/>Source: ${ev.publisher || ev.source_id}`
          );
          m.addTo(layersRef.current.landslides);
        });
      } catch {
        // Ignore overlay load error
      }
    };
    loadOverlayPoints();
  }, [selectedState]);

  const resetIndiaView = () => {
    if (mapRef.current) {
      mapRef.current.flyTo([22.8, 80.5], 5, { duration: 0.6 });
    }
  };

  return (
    <div className="ss2-card" style={{ padding: 0, overflow: 'hidden', position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '0.75rem 1rem',
          borderBottom: '1px solid var(--border-subtle)',
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Layers size={16} color="#38bdf8" />
          <strong style={{ fontSize: '0.9rem' }}>India Multi-Resolution Risk Map</strong>
          <span className="ss2-pill ss2-pill-info">
            {gridMeta.count} cells @ {gridMeta.resolution_m}m
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} /> Risk Grid
          </label>
          <label style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input type="checkbox" checked={showSlopes} onChange={(e) => setShowSlopes(e.target.checked)} /> Slopes
          </label>
          <label style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input type="checkbox" checked={showLandslides} onChange={(e) => setShowLandslides(e.target.checked)} /> Historical
          </label>
          <button type="button" className="ss2-btn ss2-btn-secondary" style={{ padding: '0.3rem 0.6rem' }} onClick={resetIndiaView}>
            <LocateFixed size={14} /> India View
          </button>
        </div>
      </div>

      <div ref={mapContainerRef} style={{ height: '470px', width: '100%', background: '#070d19' }} />

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.85rem',
          padding: '0.6rem 1rem',
          borderTop: '1px solid var(--border-subtle)',
          fontSize: '0.74rem',
          color: 'var(--text-secondary)',
        }}
      >
        <span><span style={{ color: '#10b981' }}>●</span> Validated Calibration</span>
        <span><span style={{ color: '#38bdf8' }}>●</span> Historical Data Available</span>
        <span><span style={{ color: '#f59e0b' }}>●</span> Calibration Pending</span>
        <span><span style={{ color: '#f43f5e' }}>●</span> Historical Landslide Event</span>
      </div>
    </div>
  );
}
