import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, MapPin, Eye, EyeOff, ShieldAlert, Navigation, Info, Compass } from 'lucide-react';
import targetStatesGeoJson from '../data/geojson/ne_target_states.json';

const STATE_PALETTES = {
  sikkim: { color: '#10b981', fill: '#10b981', label: 'Operational Pilot' },
  meghalaya: { color: '#f59e0b', fill: '#f59e0b', label: 'Model Calibration Pending' },
  arunachal: { color: '#38bdf8', fill: '#38bdf8', label: 'Model Calibration Pending' }
};

export default function GisRiskMap({ 
  mapId = "slopesense-gis-map",
  slopes = [], 
  landslides = [], 
  facilities = [], 
  settlements = [], 
  roads = null, 
  routePolyline = null,
  routeOrigin = null, // { lat, lon, name }
  routeDestination = null, // { lat, lon, name }
  hazardIntersections = [],
  onSelectSlope = null,
  selectedSlopeId = null,
  selectedState = null,
  height = "520px",
  showLayerControls = true,
  showHud = true,
  routeInfo = null // { distance_km, estimated_minutes, safety_status }
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupsRef = useRef({
    boundaries: null,
    slopes: null,
    landslides: null,
    facilities: null,
    settlements: null,
    roads: null,
    route: null
  });

  const [visibleLayers, setVisibleLayers] = useState({
    boundaries: true,
    slopes: true,
    landslides: true,
    facilities: true,
    settlements: true,
    roads: true,
    route: true
  });

  const toggleLayer = (layerKey) => {
    setVisibleLayers(prev => {
      const next = { ...prev, [layerKey]: !prev[layerKey] };
      const group = layerGroupsRef.current[layerKey];
      const map = mapInstanceRef.current;
      if (group && map) {
        if (next[layerKey]) {
          map.addLayer(group);
        } else {
          map.removeLayer(group);
        }
      }
      return next;
    });
  };

  // 1. Initialize Map with Original OpenStreetMap Basemap (Keyless, Public, Watermark-Free)
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapContainerRef.current._leaflet_id) {
      delete mapContainerRef.current._leaflet_id;
    }
    if (mapInstanceRef.current) return;

    const initialCenter = selectedState?.center || [27.24, 88.42];
    const initialZoom = selectedState?.zoom || 10;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: false,
      attributionControl: false
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    // Original OpenStreetMap tiles (Keyless, Public, Watermark-Free)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors | Boundaries: <a href="http://datameet.org" target="_blank" rel="noreferrer">DataMeet</a>'
    }).addTo(map);

    // Initialize layer groups attached to map
    const lg = {
      boundaries: L.layerGroup().addTo(map),
      slopes: L.layerGroup().addTo(map),
      landslides: L.layerGroup().addTo(map),
      facilities: L.layerGroup().addTo(map),
      settlements: L.layerGroup().addTo(map),
      roads: L.layerGroup().addTo(map),
      route: L.layerGroup().addTo(map)
    };
    layerGroupsRef.current = lg;
    mapInstanceRef.current = map;

    // Trigger initial invalidation
    requestAnimationFrame(() => map.invalidateSize());
    const timer = setTimeout(() => map.invalidateSize(), 200);

    // ResizeObserver for dynamic container resizes & tab switches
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

  // 2. Update Viewport and Administrative Boundaries on State Switch
  useEffect(() => {
    const map = mapInstanceRef.current;
    const bGroup = layerGroupsRef.current?.boundaries;
    if (!map || !bGroup) return;

    bGroup.clearLayers();

    const activeStateId = selectedState?.id || 'sikkim';
    const activePalette = STATE_PALETTES[activeStateId] || { color: '#00e5ff', fill: '#00e5ff' };

    // Render DataMeet administrative boundaries
    const boundaryLayer = L.geoJSON(targetStatesGeoJson, {
      style: (feature) => {
        const featureStateId = feature.properties?.state_id || 
          (feature.properties?.ST_NM?.toLowerCase().includes('sikkim') ? 'sikkim' : 
           feature.properties?.ST_NM?.toLowerCase().includes('meghalaya') ? 'meghalaya' : 'arunachal');

        const isActive = featureStateId === activeStateId;
        const pal = STATE_PALETTES[featureStateId] || activePalette;

        return {
          color: isActive ? pal.color : 'rgba(255, 255, 255, 0.25)',
          weight: isActive ? 3 : 1,
          opacity: isActive ? 1.0 : 0.45,
          fillColor: pal.fill,
          fillOpacity: isActive ? 0.16 : 0.04,
          dashArray: isActive ? null : '4, 4'
        };
      },
      onEachFeature: (feature, layer) => {
        const name = feature.properties?.ST_NM || 'Northeast State';
        layer.bindTooltip(`<strong>${name}</strong> (DataMeet Boundary)`, {
          sticky: true,
          className: 'leaflet-dark-tooltip'
        });
      }
    });

    bGroup.addLayer(boundaryLayer);

    // If no route polyline or route pins are active, fit bounds to the selected state
    if (!routePolyline && !routeOrigin) {
      if (selectedState?.bounds && Array.isArray(selectedState.bounds)) {
        map.fitBounds(selectedState.bounds, { padding: [35, 35], duration: 0.8 });
      } else if (selectedState?.center) {
        map.flyTo(selectedState.center, selectedState.zoom || 9, { duration: 0.8 });
      }
    }
  }, [selectedState, routePolyline, routeOrigin]);

  // 3. Update Monitored Slopes Layer (For Active State)
  useEffect(() => {
    const group = layerGroupsRef.current?.slopes;
    if (!group) return;
    group.clearLayers();

    slopes.forEach(s => {
      const isSelected = selectedSlopeId === s.slope_id;
      let color = '#10b981'; // LOW
      if (s.hazard_level === 'CRITICAL') color = '#f43f5e';
      else if (s.hazard_level === 'HIGH') color = '#f59e0b';
      else if (s.hazard_level === 'MODERATE') color = '#6366f1';

      const circle = L.circleMarker([s.latitude, s.longitude], {
        radius: isSelected ? 14 : 9,
        fillColor: color,
        color: isSelected ? '#ffffff' : '#0f172a',
        weight: isSelected ? 3 : 1.5,
        fillOpacity: 0.88
      });

      const popupContent = `
        <div style="font-family: 'Inter', sans-serif; min-width: 210px; color: #0f172a; padding: 2px;">
          <div style="font-weight: 700; font-size: 14px; margin-bottom: 2px; color: #0f172a;">${s.name}</div>
          <div style="font-size: 11px; color: #64748b; margin-bottom: 8px;">${s.district || ''}, ${s.state || ''}</div>
          <div style="font-size: 12px; margin-bottom: 4px;"><strong>Hazard Level:</strong> <span style="color: ${color}; font-weight: 700;">${s.hazard_level} (${s.risk_score})</span></div>
          <div style="font-size: 12px; margin-bottom: 4px;"><strong>Slope:</strong> ${s.slope_deg}° | <strong>Elev:</strong> ${s.elevation_m}m</div>
          <div style="font-size: 12px; margin-bottom: 8px;"><strong>Lifeline:</strong> ${s.nearest_road}</div>
          <button id="btn-select-${s.slope_id}" style="background: #0284c7; color: white; border: none; padding: 6px 12px; border-radius: 4px; font-size: 11px; cursor: pointer; width: 100%; font-weight: 600;">
            Select Slope Corridor
          </button>
        </div>
      `;

      circle.bindPopup(popupContent);
      circle.on('popupopen', () => {
        const btn = document.getElementById(`btn-select-${s.slope_id}`);
        if (btn && onSelectSlope) {
          btn.onclick = () => onSelectSlope(s.slope_id);
        }
      });

      circle.on('click', () => {
        if (onSelectSlope) onSelectSlope(s.slope_id);
      });

      group.addLayer(circle);
    });
  }, [slopes, selectedSlopeId, onSelectSlope]);

  // 4. Update Landslides Layer (For Active State)
  useEffect(() => {
    const group = layerGroupsRef.current?.landslides;
    if (!group) return;
    group.clearLayers();

    landslides.forEach(ls => {
      const marker = L.circleMarker([ls.latitude, ls.longitude], {
        radius: 4.5,
        fillColor: '#dc2626',
        color: '#ffffff',
        weight: 0.8,
        fillOpacity: 0.75
      });

      marker.bindPopup(`
        <div style="font-family: 'Inter', sans-serif; font-size: 12px; color: #0f172a;">
          <div style="font-weight: 700; color: #dc2626; margin-bottom: 4px;">Verified Landslide Event</div>
          <div><strong>ID:</strong> ${ls.event_id}</div>
          <div><strong>State / District:</strong> ${ls.state} (${ls.district || ''})</div>
          <div><strong>Date:</strong> ${ls.event_date || 'Historical'}</div>
          <div><strong>Type:</strong> ${ls.landslide_type}</div>
          <div><strong>Trigger:</strong> ${ls.trigger}</div>
          <div><strong>Source:</strong> ${ls.source_id || ls.publisher}</div>
          <div style="font-size: 10px; color: #64748b; margin-top: 4px;">Provenance: ${ls.provenance || 'OBSERVED'}</div>
        </div>
      `);

      group.addLayer(marker);
    });
  }, [landslides]);

  // 5. Update Critical Facilities Layer (For Active State)
  useEffect(() => {
    const group = layerGroupsRef.current?.facilities;
    if (!group) return;
    group.clearLayers();

    facilities.forEach(f => {
      const isHosp = f.kind === 'hospital' || f.emergency === 'yes';
      const marker = L.circleMarker([f.latitude, f.longitude], {
        radius: isHosp ? 6.5 : 4.5,
        fillColor: isHosp ? '#0284c7' : '#059669',
        color: '#ffffff',
        weight: 1.2,
        fillOpacity: 0.85
      });

      marker.bindPopup(`
        <div style="font-family: 'Inter', sans-serif; font-size: 12px; color: #0f172a;">
          <div style="font-weight: 700; color: #0284c7; margin-bottom: 4px;">${f.name}</div>
          <div><strong>Category:</strong> ${f.kind}</div>
          <div><strong>State:</strong> ${f.state || 'Northeast'}</div>
          <div><strong>Emergency Status:</strong> ${f.emergency}</div>
          <div><strong>Operator:</strong> ${f.operator}</div>
          <div style="font-size: 10px; color: #64748b; margin-top: 4px;">Source: OpenStreetMap</div>
        </div>
      `);

      group.addLayer(marker);
    });
  }, [facilities]);

  // 6. Update Settlements Layer (For Active State)
  useEffect(() => {
    const group = layerGroupsRef.current?.settlements;
    if (!group) return;
    group.clearLayers();

    settlements.forEach(s => {
      const isTown = s.place_type === 'town' || s.place_type === 'city';
      const marker = L.circleMarker([s.latitude, s.longitude], {
        radius: isTown ? 6 : 4,
        fillColor: '#8b5cf6',
        color: '#ffffff',
        weight: 1,
        fillOpacity: 0.8
      });

      marker.bindPopup(`
        <div style="font-family: 'Inter', sans-serif; font-size: 12px; color: #0f172a;">
          <div style="font-weight: 700; color: #7c3aed; margin-bottom: 2px;">${s.name}</div>
          <div><strong>Classification:</strong> ${s.place_type}</div>
          <div><strong>State:</strong> ${s.state || 'Northeast'}</div>
          ${s.population ? `<div><strong>Population:</strong> ${s.population.toLocaleString()}</div>` : ''}
          <div style="font-size: 10px; color: #64748b; margin-top: 4px;">Source: OpenStreetMap</div>
        </div>
      `);

      group.addLayer(marker);
    });
  }, [settlements]);

  // 7. Update Roads Layer (GeoJSON)
  useEffect(() => {
    const group = layerGroupsRef.current?.roads;
    if (!group) return;
    group.clearLayers();

    if (!roads || !roads.features || roads.features.length === 0) return;

    try {
      const roadGeoJson = L.geoJSON(roads, {
        style: (feature) => {
          const hw = feature.properties?.highway || '';
          let color = '#475569';
          let weight = 1.2;
          if (hw === 'trunk' || hw === 'primary') {
            color = '#f97316';
            weight = 2.4;
          } else if (hw === 'secondary') {
            color = '#fbbf24';
            weight = 1.8;
          }
          return { color, weight, opacity: 0.7 };
        },
        onEachFeature: (feature, layer) => {
          const p = feature.properties || {};
          layer.bindPopup(`
            <div style="font-family: 'Inter', sans-serif; font-size: 12px; color: #0f172a;">
              <div style="font-weight: 700;">${p.name || 'Road Corridor'}</div>
              <div>Class: ${p.highway || 'road'}</div>
              <div>Surface: ${p.surface || 'Paved'}</div>
            </div>
          `);
        }
      });
      group.addLayer(roadGeoJson);
    } catch (e) {
      console.error("Roads render error:", e);
    }
  }, [roads]);

  // 8. Update Route Polyline & Origin / Destination Pins (Feature 4 Routing)
  useEffect(() => {
    const group = layerGroupsRef.current?.route;
    const map = mapInstanceRef.current;
    if (!group || !map) return;
    group.clearLayers();

    // 8.1 Place Origin Marker if provided
    if (routeOrigin && routeOrigin.lat && routeOrigin.lon) {
      const originIcon = L.divIcon({
        className: 'route-origin-pin',
        html: `
          <div style="display: flex; flex-direction: column; align-items: center;">
            <div style="background: #10b981; color: #ffffff; font-weight: 800; font-size: 10px; padding: 2px 7px; border-radius: 4px; border: 1px solid #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.5); white-space: nowrap;">
              ORIGIN: ${routeOrigin.name || 'Start'}
            </div>
            <div style="width: 14px; height: 14px; border-radius: 50%; background: #10b981; border: 2.5px solid #ffffff; margin-top: 2px; box-shadow: 0 0 10px #10b981;"></div>
          </div>
        `,
        iconSize: [140, 40],
        iconAnchor: [70, 36]
      });
      const oMarker = L.marker([routeOrigin.lat, routeOrigin.lon], { icon: originIcon });
      oMarker.bindPopup(`<b>Route Origin:</b> ${routeOrigin.name || ''}<br/>Coordinates: ${routeOrigin.lat}, ${routeOrigin.lon}`);
      group.addLayer(oMarker);
    }

    // 8.2 Place Destination Marker if provided
    if (routeDestination && routeDestination.lat && routeDestination.lon) {
      const destIcon = L.divIcon({
        className: 'route-dest-pin',
        html: `
          <div style="display: flex; flex-direction: column; align-items: center;">
            <div style="background: #f43f5e; color: #ffffff; font-weight: 800; font-size: 10px; padding: 2px 7px; border-radius: 4px; border: 1px solid #ffffff; box-shadow: 0 2px 8px rgba(0,0,0,0.5); white-space: nowrap;">
              DEST: ${routeDestination.name || 'Destination'}
            </div>
            <div style="width: 14px; height: 14px; border-radius: 50%; background: #f43f5e; border: 2.5px solid #ffffff; margin-top: 2px; box-shadow: 0 0 10px #f43f5e;"></div>
          </div>
        `,
        iconSize: [140, 40],
        iconAnchor: [70, 36]
      });
      const dMarker = L.marker([routeDestination.lat, routeDestination.lon], { icon: destIcon });
      dMarker.bindPopup(`<b>Route Destination:</b> ${routeDestination.name || ''}<br/>Coordinates: ${routeDestination.lat}, ${routeDestination.lon}`);
      group.addLayer(dMarker);
    }

    // 8.3 Render Calculated Route Polyline
    if (routePolyline && Array.isArray(routePolyline) && routePolyline.length > 1) {
      // Robust conversion: GeoJSON coordinates are [lon, lat], Leaflet requires [lat, lon]
      const latlngs = routePolyline.map(coord => {
        const lat = coord[0] > 50 ? coord[1] : coord[0];
        const lon = coord[0] > 50 ? coord[0] : coord[1];
        return [lat, lon];
      });

      const halo = L.polyline(latlngs, {
        color: '#0284c7',
        weight: 8,
        opacity: 0.6
      });
      const polyline = L.polyline(latlngs, {
        color: '#38bdf8',
        weight: 4,
        opacity: 0.98
      });

      polyline.bindPopup(`
        <div style="font-family: inherit; font-size: 12px; color: #0f172a; padding: 2px;">
          <div style="font-weight: 700; color: #0284c7; margin-bottom: 4px;">Topological Calculated Route</div>
          <div>${routeInfo?.distance_km ? `Distance: <strong>${routeInfo.distance_km} km</strong>` : ''}</div>
          <div>${routeInfo?.estimated_minutes ? `Est. Travel Time: <strong>${routeInfo.estimated_minutes} mins</strong>` : ''}</div>
          <div style="font-size: 10px; color: #10b981; margin-top: 4px; font-weight: 600;">Computed via Dijkstra Algorithm on OSM Graph</div>
        </div>
      `);

      group.addLayer(halo);
      group.addLayer(polyline);

      // 8.4 Highlight Hazard Intersections along route
      if (hazardIntersections && hazardIntersections.length > 0) {
        hazardIntersections.forEach(hz => {
          if (hz.latitude && hz.longitude) {
            const warnMarker = L.circleMarker([hz.latitude, hz.longitude], {
              radius: 9,
              fillColor: '#f59e0b',
              color: '#ffffff',
              weight: 2,
              fillOpacity: 0.9
            });
            warnMarker.bindPopup(`
              <div style="font-family: inherit; font-size: 12px; color: #0f172a;">
                <div style="font-weight: 700; color: #d97706;">⚠️ Hazard Warning Corridor</div>
                <div><strong>Location:</strong> ${hz.location_name || 'Active Hazard'}</div>
                <div><strong>Proximity to Path:</strong> ${hz.proximity_m || 0}m</div>
                <div style="font-size: 10px; color: #b45309; margin-top: 4px;">Exercise elevated caution along this road segment.</div>
              </div>
            `);
            group.addLayer(warnMarker);
          }
        });
      }

      try {
        map.fitBounds(polyline.getBounds(), { padding: [50, 50], maxZoom: 13 });
      } catch (err) {
        // bounds fit fallback
      }
    } else if (routeOrigin && routeDestination && routeOrigin.lat && routeDestination.lat) {
      // Fit bounds to origin and destination pins
      try {
        const bounds = L.latLngBounds(
          [routeOrigin.lat, routeOrigin.lon],
          [routeDestination.lat, routeDestination.lon]
        );
        map.fitBounds(bounds, { padding: [60, 60], maxZoom: 12 });
      } catch (err) {}
    }
  }, [routePolyline, routeOrigin, routeDestination, hazardIntersections, routeInfo]);

  const stateName = selectedState ? selectedState.name : 'Sikkim';
  const isOperational = !selectedState || selectedState.id === 'sikkim';

  return (
    <div style={{ position: 'relative', width: '100%', height: height, minHeight: 460 }}>
      {/* Map Viewport */}
      <div 
        ref={mapContainerRef} 
        className="map-viewport" 
        id={mapId} 
        style={{ width: '100%', height: '100%', minHeight: 460, borderRadius: '12px', overflow: 'hidden', background: '#090e17' }} 
      />

      {/* State Demarcation HUD in Top Right */}
      {showHud && (
        <div style={{
          position: 'absolute',
          top: 16,
          right: 16,
          zIndex: 500,
          background: 'rgba(15, 23, 42, 0.90)',
          backdropFilter: 'blur(12px)',
          border: `1px solid ${isOperational ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`,
          borderRadius: '10px',
          padding: '10px 14px',
          maxWidth: '380px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
          pointerEvents: 'none'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 4 }}>
            <div style={{ 
              fontWeight: 800, 
              fontSize: '0.85rem', 
              color: isOperational ? '#10b981' : '#f59e0b', 
              letterSpacing: '0.04em' 
            }}>
              {stateName.toUpperCase()} SECTOR
            </div>
            <span style={{ 
              fontSize: '0.68rem', 
              padding: '2px 8px', 
              borderRadius: 4, 
              fontWeight: 700, 
              background: isOperational ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
              color: isOperational ? '#10b981' : '#f59e0b',
              border: `1px solid ${isOperational ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.4)'}`
            }}>
              {isOperational ? 'Operational Pilot' : 'Model Calibration Pending'}
            </span>
          </div>
          <div style={{ fontSize: '0.74rem', color: '#94a3b8', lineHeight: 1.4 }}>
            {isOperational ? (
              <span>Active verified models, 30m DEM derivatives, and full telemetry monitoring in Sikkim.</span>
            ) : (
              <span>Verified state inventory & critical assets displayed. Sikkim ML weights are <strong>suspended</strong> pending local calibration.</span>
            )}
          </div>
        </div>
      )}

      {/* Layer Toggles Floating Control */}
      {showLayerControls && (
        <div className="map-floating-panel" style={{
          position: 'absolute',
          top: 16,
          left: 16,
          zIndex: 500,
          background: 'rgba(15, 23, 42, 0.88)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '12px',
          padding: '12px 14px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          minWidth: 210
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <Layers size={14} color="#00e5ff" /> {stateName} Map Layers
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              { key: 'boundaries', label: 'State Boundaries', color: isOperational ? '#10b981' : '#f59e0b', count: 'DataMeet' },
              { key: 'slopes', label: 'Monitored Slopes', color: '#10b981', count: slopes.length },
              { key: 'landslides', label: 'Verified Landslides', color: '#dc2626', count: landslides.length },
              { key: 'facilities', label: 'Emergency Facilities', color: '#0284c7', count: facilities.length },
              { key: 'settlements', label: 'Settlements & Towns', color: '#8b5cf6', count: settlements.length },
              { key: 'roads', label: 'Road Lifelines', color: '#f97316', count: roads?.features?.length || (isOperational ? '4,017' : 'Pending') }
            ].map(item => (
              <div 
                key={item.key} 
                onClick={() => toggleLayer(item.key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '4px 6px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  background: visibleLayers[item.key] ? 'rgba(255, 255, 255, 0.06)' : 'transparent',
                  transition: 'background 0.2s ease'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: item.color }} />
                  <span style={{ color: visibleLayers[item.key] ? '#f8fafc' : '#64748b' }}>{item.label}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>{item.count}</span>
                  {visibleLayers[item.key] ? <Eye size={12} color="#10b981" /> : <EyeOff size={12} color="#64748b" />}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Legend at Bottom Right */}
      <div className="map-legend-panel" style={{
        position: 'absolute',
        bottom: 16,
        right: 16,
        zIndex: 500,
        background: 'rgba(15, 23, 42, 0.88)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '10px',
        padding: '8px 14px',
        fontSize: '0.74rem',
        color: '#cbd5e1',
        display: 'flex',
        gap: 14,
        alignItems: 'center',
        boxShadow: '0 6px 18px rgba(0,0,0,0.4)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f43f5e' }} /> Critical Hazard
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b' }} /> High Hazard
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#6366f1' }} /> Moderate
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }} /> Normal/Low
        </div>
      </div>
    </div>
  );
}
