import { useEffect, useRef, useState } from "react";
import { haversineKm } from "../../utils/geoUtils";

// Fallback zones used only if no zones prop is provided
const FALLBACK_ZONES = [
  { id: "Z001", name: "Gulf of Mannar North", lat: 9.18, lon: 79.45, confidence: 94, species: "Indian Oil Sardine", sst: 27.3, chlorophyll: 4.2, distance_km: 48, depth_m: "20-40", wind: "12 kts", wave: "1.2m" },
  { id: "Z002", name: "Palk Bay Central", lat: 10.02, lon: 79.88, confidence: 87, species: "Indian Mackerel", sst: 26.8, chlorophyll: 3.8, distance_km: 62, depth_m: "15-30", wind: "15 kts", wave: "1.5m" },
  { id: "Z003", name: "Mannar Ridge", lat: 8.75, lon: 78.92, confidence: 79, species: "Yellowfin Tuna", sst: 28.1, chlorophyll: 2.9, distance_km: 95, depth_m: "40-80", wind: "18 kts", wave: "2.0m" },
  { id: "Z004", name: "Tuticorin Shelf", lat: 8.82, lon: 78.15, confidence: 91, species: "Banana Prawn", sst: 27.6, chlorophyll: 5.1, distance_km: 35, depth_m: "10-25", wind: "10 kts", wave: "0.9m" },
  { id: "Z005", name: "Rameshwaram Banks", lat: 9.35, lon: 79.35, confidence: 83, species: "Indian Anchovy", sst: 27.1, chlorophyll: 3.5, distance_km: 41, depth_m: "15-35", wind: "14 kts", wave: "1.3m" },
];

const confidenceColor = (c) => {
  if (c >= 85) return { stroke: "#a3e635", fill: "#a3e63520", label: "HIGH" };
  if (c >= 70) return { stroke: "#fbbf24", fill: "#fbbf2420", label: "MED" };
  return { stroke: "#f43f5e", fill: "#f43f5e20", label: "LOW" };
};

const layerColor = (zone, layer) => {
  if (layer === "SST") {
    if (zone.sst >= 28) return { stroke: "#f43f5e", fill: "#f43f5e20" };
    if (zone.sst >= 27) return { stroke: "#fbbf24", fill: "#fbbf2420" };
    return { stroke: "#38bdf8", fill: "#38bdf820" };
  }
  if (layer === "Chlorophyll") {
    if (zone.chlorophyll >= 4.5) return { stroke: "#16a34a", fill: "#16a34a20" };
    if (zone.chlorophyll >= 3) return { stroke: "#a3e635", fill: "#a3e63520" };
    return { stroke: "#64748b", fill: "#64748b20" };
  }
  if (layer === "Weather") {
    const waveVal = parseFloat(zone.wave);
    if (waveVal >= 2.0) return { stroke: "#f43f5e", fill: "#f43f5e20" };
    if (waveVal >= 1.3) return { stroke: "#fbbf24", fill: "#fbbf2420" };
    return { stroke: "#a3e635", fill: "#a3e63520" };
  }
  return confidenceColor(zone.confidence);
};

const LEGEND_CONFIG = {
  "PFZ Zones": { title: "Confidence", items: [
    { color: "#a3e635", label: "High ≥85%" },
    { color: "#fbbf24", label: "Medium 70–84%" },
    { color: "#f43f5e", label: "Low <70%" },
  ]},
  "SST": { title: "Sea Surface Temp", items: [
    { color: "#f43f5e", label: "Hot ≥28°C" },
    { color: "#fbbf24", label: "Warm 27–28°C" },
    { color: "#38bdf8", label: "Cool <27°C" },
  ]},
  "Chlorophyll": { title: "Chlorophyll-a", items: [
    { color: "#16a34a", label: "Bloom ≥4.5 mg/m³" },
    { color: "#a3e635", label: "Moderate ≥3" },
    { color: "#64748b", label: "Low <3" },
  ]},
  "Weather": { title: "Wave Height", items: [
    { color: "#f43f5e", label: "Danger ≥2.0m" },
    { color: "#fbbf24", label: "Caution ≥1.3m" },
    { color: "#a3e635", label: "Safe <1.3m" },
  ]},
};

/**
 * FishingMap — GPS-aware map component
 * 
 * Props:
 *  - selectedZone: currently selected zone ID
 *  - onZoneSelect: callback when zone is selected
 *  - activeLayer: current map overlay layer
 *  - onLayerChange: callback when layer changes
 *  - userPosition: { lat, lon } from LocationProvider (GPS or harbor)
 *  - locationSource: "gps" | "harbor" — determines marker style
 *  - locationLabel: display name (e.g. "Tuticorin Harbor" or "Your Location")
 */
export default function FishingMap({ zones: zonesProp, selectedZone, onZoneSelect, activeLayer, onLayerChange, userPosition, locationSource, locationLabel, optimizedRoute }) {
  // Use zones from prop (real API data) or fall back to hardcoded
  const activeZones = (zonesProp && zonesProp.length > 0) ? zonesProp : FALLBACK_ZONES;
  // Use a ref so useEffect can access latest zones without being in dep array
  const zonesRef = useRef(activeZones);
  zonesRef.current = activeZones;
  const mapRef = useRef(null);
  const leafletRef = useRef(null);
  const markersRef = useRef([]);
  const routeRef = useRef(null);
  const optRouteRef = useRef([]);   // layers for optimized multi-stop route
  const userMarkerRef = useRef(null);
  const [mapReady, setMapReady] = useState(false);

  // ── Initialize map ──────────────────────────────────────────────────────
  useEffect(() => {
    if (leafletRef.current) return;

    const linkEl = document.createElement("link");
    linkEl.rel = "stylesheet";
    linkEl.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(linkEl);

    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = () => initMap();
    document.head.appendChild(script);

    return () => {
      if (leafletRef.current) {
        leafletRef.current.remove();
        leafletRef.current = null;
      }
    };
  }, []);

  const initMap = () => {
    if (!mapRef.current || leafletRef.current) return;
    const L = window.L;

    const map = L.map(mapRef.current, {
      center: [9.0, 79.0],
      zoom: 8,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      maxZoom: 15,
      subdomains: "abcd",
    }).addTo(map);

    L.control.zoom({ position: "bottomright" }).addTo(map);

    // Zone markers are added by the separate useEffect when zones data arrives
    // This prevents crashes when ZONES is empty on initial render

    // Current direction arrows
    addCurrentArrows(L, map);

    leafletRef.current = map;
    setMapReady(true);

    window.__aquanet_select = (id) => {
      onZoneSelect && onZoneSelect(id);
    };
  };

  const addCurrentArrows = (L, map) => {
    const arrowPoints = [
      [9.5, 78.5], [9.8, 79.1], [8.9, 79.6], [8.5, 78.8], [9.2, 79.9],
    ];
    arrowPoints.forEach(([lat, lon]) => {
      const angle = 120 + Math.random() * 60;
      const arrowIcon = L.divIcon({
        html: `<div class="current-arrow" style="transform:rotate(${angle}deg)">→</div>`,
        className: "",
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });
      L.marker([lat, lon], { icon: arrowIcon, interactive: false }).addTo(map);
    });
  };

  // ── Update zone markers when zones prop changes ─────────────────────────
  useEffect(() => {
    if (!leafletRef.current || !mapReady || !window.L) return;
    try {
      const L = window.L;
      const map = leafletRef.current;

      // Ensure map projection is ready before adding circles
      map.invalidateSize();

      // Remove old zone markers safely
      markersRef.current.forEach(({ circle, label }) => {
        try { map.removeLayer(circle); } catch {}
        try { map.removeLayer(label); } catch {}
      });
      markersRef.current = [];

      // Add new zone markers from prop data
      zonesRef.current.forEach((zone) => {
        if (!zone) return;
        const lat = Number(zone.lat);
        const lon = Number(zone.lon);
        if (!isFinite(lat) || !isFinite(lon)) return; // skip bad coords
        const conf = Number(zone.confidence) || 0;
        const col = confidenceColor(conf);

        const pixelRadius = 18 + Math.round(conf / 10); // 18–28px based on confidence

        const circle = L.circleMarker([lat, lon], {
          radius: pixelRadius,
          color: col.stroke,
          fillColor: col.fill,
          fillOpacity: 0.4,
          weight: 2,
          dashArray: conf >= 85 ? null : "6 4",
        }).addTo(map);

        const labelIcon = L.divIcon({
          html: `<div class="zone-label" style="border-color:${col.stroke};color:${col.stroke}">
            <span class="zone-conf">${conf}%</span>
            <span class="zone-id">${zone.id}</span>
          </div>`,
          className: "",
          iconSize: [60, 36],
          iconAnchor: [30, 18],
        });

        const labelMarker = L.marker([lat, lon], { icon: labelIcon }).addTo(map);

        const popupContent = (distStr) => `
          <div class="leaf-popup">
            <div class="popup-header" style="border-bottom:1px solid ${col.stroke}30">
              <div class="popup-title">${zone.name || zone.id}</div>
              <div class="popup-badge" style="background:${col.stroke}20;color:${col.stroke};border:1px solid ${col.stroke}40">${col.label}</div>
            </div>
            <div class="popup-grid">
              <div class="popup-row"><span>🐟 Species</span><span>${zone.species || "Unknown"}</span></div>
              <div class="popup-row"><span>🎯 Confidence</span><span style="color:${col.stroke};font-weight:700">${conf}%</span></div>
              <div class="popup-row"><span>📍 Distance</span><span>${distStr}</span></div>
            </div>
            
            <div class="transparency-panel" style="border-top:1px solid ${col.stroke}20">
              <div class="transparency-title">WHY THIS ZONE?</div>
              <div class="transparency-item">
                <span class="t-dot" style="background:${zone.sst >= 27 ? '#a3e635' : '#fbbf24'}"></span>
                <span class="t-label">SST: ${zone.sst}°C (${zone.sst >= 27 ? 'Favorable' : 'Sub-optimal'})</span>
              </div>
              <div class="transparency-item">
                <span class="t-dot" style="background:${zone.chlorophyll >= 3.0 ? '#a3e635' : '#fbbf24'}"></span>
                <span class="t-label">Chlorophyll: ${zone.chlorophyll} (${zone.chlorophyll >= 3.0 ? 'High Bloom' : 'Moderate'})</span>
              </div>
              <div class="transparency-item">
                <span class="t-dot" style="background:${zone.historical_adjustment_pct >= 0 ? '#a3e635' : '#f43f5e'}"></span>
                <span class="t-label">History: ${zone.historical_adjustment_pct}% (${zone.historical_adjustment_pct >= 0 ? 'Verified' : 'Unreliable'})</span>
              </div>
              <div class="transparency-item">
                <span class="t-dot" style="background:${zone.wave_height < 1.5 ? '#a3e635' : '#f43f5e'}"></span>
                <span class="t-label">Weather: ${zone.wave_height}m (${zone.wave_height < 1.5 ? 'Safe' : 'Caution'})</span>
              </div>
            </div>

            <button class="popup-btn" onclick="window.__aquanet_select('${zone.id}')">
              🗺️ Get Route
            </button>
          </div>
        `;

        circle.bindPopup(popupContent(`${zone.distance_km ?? "?"} km`), { maxWidth: 280 });
        labelMarker.bindPopup(popupContent(`${zone.distance_km ?? "?"} km`), { maxWidth: 280 });

        circle.on("click", () => onZoneSelect && onZoneSelect(zone.id));
        markersRef.current.push({ id: zone.id, circle, label: labelMarker, popupFn: popupContent });
      });

      window.__aquanet_select = (id) => {
        onZoneSelect && onZoneSelect(id);
      };
    } catch (err) {
      console.error("FishingMap zone render error:", err);
    }
  }, [zonesProp, mapReady]);

  // ── FIX: User location marker — shows ONLY when position is known ─────
  useEffect(() => {
    if (!leafletRef.current || !mapReady || !userPosition) return;
    const { lat, lon } = userPosition;
    if (lat == null || lon == null || !isFinite(lat) || !isFinite(lon)) return;
    
    const L = window.L;
    const map = leafletRef.current;

    // Remove old user marker
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }

    const isGps = locationSource === "gps";
    const markerLabel = locationLabel || (isGps ? "Your Location" : "Selected Harbor");

    // Different marker styles for GPS vs Harbor
    const markerHtml = isGps
      ? `<div class="user-gps-marker">
           <div class="gps-accuracy-ring"></div>
           <div class="gps-pulse"></div>
           <div class="gps-dot">📍</div>
         </div>`
      : `<div class="port-marker">
           <div class="port-pulse"></div>
           <div class="port-inner">⚓</div>
         </div>`;

    const userIcon = L.divIcon({
      html: markerHtml,
      className: "",
      iconSize: [50, 50],
      iconAnchor: [25, 25],
    });

    const popupHtml = `
      <div class="leaf-popup port-popup">
        <div class="popup-title">${isGps ? "📍" : "⚓"} ${markerLabel}</div>
        <div class="popup-row"><span>Type:</span><span>${isGps ? "GPS Location" : "Fishing Harbor"}</span></div>
        <div class="popup-row"><span>Lat/Lon:</span><span class="mono">${userPosition.lat.toFixed(4)}°N, ${userPosition.lon.toFixed(4)}°E</span></div>
        <div class="popup-row"><span>Source:</span><span class="safe-badge">${isGps ? "LIVE GPS" : "MANUAL"}</span></div>
      </div>
    `;

    const marker = L.marker([lat, lon], { icon: userIcon, zIndexOffset: 1000 })
      .addTo(map)
      .bindPopup(popupHtml);

    userMarkerRef.current = marker;

    // FIX: Update popup distances in all zone markers based on user's real position
    markersRef.current.forEach(({ id, circle, label, popupFn }) => {
      const zone = zonesRef.current.find((z) => z.id === id);
      if (!zone || !popupFn) return;
      const zLat = Number(zone.lat);
      const zLon = Number(zone.lon);
      if (!isFinite(zLat) || !isFinite(zLon)) return;

      const realDist = haversineKm(lat, lon, zLat, zLon);
      const distStr = `${Math.round(realDist)} km`;
      circle.setPopupContent(popupFn(distStr));
      label.setPopupContent(popupFn(distStr));
    });

  }, [userPosition, locationSource, locationLabel, mapReady]);

  // ── FIX: Route from user's actual position ────────────────────────────
  useEffect(() => {
    if (!leafletRef.current || !mapReady) return;
    try {
      const L = window.L;
      const map = leafletRef.current;

      if (routeRef.current) {
        routeRef.current.forEach((l) => { try { map.removeLayer(l); } catch {} });
        routeRef.current = null;
      }

      if (selectedZone && userPosition) {
        const zone = zonesRef.current.find((z) => z.id === selectedZone);
        if (!zone || !zone.lat || !zone.lon) return;

        const startLat = Number(userPosition.lat);
        const startLon = Number(userPosition.lon);
        const zoneLat = Number(zone.lat);
        const zoneLon = Number(zone.lon);
        if (!startLat || !startLon || !zoneLat || !zoneLon) return;

        const midLat = (startLat + zoneLat) / 2;
        const midLon = (startLon + zoneLon) / 2 + 0.3;

        const routeLine = L.polyline(
          [[startLat, startLon], [midLat, midLon], [zoneLat, zoneLon]],
          { color: "#38bdf8", weight: 2.5, dashArray: "10 6", opacity: 0.9 }
        ).addTo(map);

        const glowLine = L.polyline(
          [[startLat, startLon], [midLat, midLon], [zoneLat, zoneLon]],
          { color: "#38bdf820", weight: 8, opacity: 1 }
        ).addTo(map);

        const col = confidenceColor(Number(zone.confidence) || 0);
        const destIcon = L.divIcon({
          html: `<div class="dest-marker" style="border-color:${col.stroke};box-shadow:0 0 16px ${col.stroke}60">
            <div style="color:${col.stroke}">🎯</div>
          </div>`,
          className: "",
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        });
        const destMarker = L.marker([zoneLat, zoneLon], { icon: destIcon }).addTo(map);

        routeRef.current = [routeLine, glowLine, destMarker];

        const bounds = L.latLngBounds([[startLat, startLon], [zoneLat, zoneLon]]);
        map.fitBounds(bounds, { padding: [80, 80] });
      }
    } catch (err) {
      console.error("Route draw error:", err);
    }
  }, [selectedZone, mapReady, userPosition]);

  // ── Optimized multi-stop route polyline ──────────────────────────────────
  useEffect(() => {
    if (!leafletRef.current || !mapReady || !window.L) return;
    try {
      const L = window.L;
      const map = leafletRef.current;

      // Clear previous optimized route layers
      optRouteRef.current.forEach((l) => { try { map.removeLayer(l); } catch {} });
      optRouteRef.current = [];

      if (!optimizedRoute?.route?.length) return;

      const userPos = optimizedRoute.user_position;
      const waypoints = optimizedRoute.route;

      // Build coordinate array: user → waypoint0 → waypoint1 → ... → user
      const coords = [];
      if (userPos) coords.push([Number(userPos.lat), Number(userPos.lon)]);
      waypoints.forEach((wp) => {
        const lat = Number(wp.lat), lon = Number(wp.lon);
        if (isFinite(lat) && isFinite(lon)) coords.push([lat, lon]);
      });

      if (userPos) {
        const uLat = Number(userPos.lat), uLon = Number(userPos.lon);
        if (isFinite(uLat) && isFinite(uLon)) {
          coords.push([uLat, uLon]);
        }
      }

      if (coords.length < 2) return;

      // Glow polyline
      const glow = L.polyline(coords, { color: "#22d3ee30", weight: 10, opacity: 1 }).addTo(map);
      // Main route line
      const line = L.polyline(coords, {
        color: "#22d3ee", weight: 2.5, dashArray: "10 5", opacity: 0.9,
      }).addTo(map);

      // Waypoint markers: primary = green, fallbacks = orange
      const wpMarkers = waypoints.map((wp, i) => {
        const lat = Number(wp.lat), lon = Number(wp.lon);
        if (!isFinite(lat) || !isFinite(lon)) return null;
        const isPrimary = i === 0;
        const color = isPrimary ? "#a3e635" : "#fbbf24";
        const icon = L.divIcon({
          html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid #0f172a;box-shadow:0 0 8px ${color}80;"></div>`,
          className: "", iconSize: [14, 14], iconAnchor: [7, 7],
        });
        const m = L.marker([lat, lon], { icon }).addTo(map);
        m.bindPopup(`<div class="leaf-popup" style="font-size:11px">
          <b style="color:${color}">${isPrimary ? "⭐ PRIMARY" : `#${i+1} FALLBACK`}</b><br>
          ${wp.name}<br>
          <span style="color:#94a3b8">${wp.primary_species} · ${wp.confidence_pct}% · ${wp.distance_from_prev_km} km</span>
        </div>`);
        return m;
      }).filter(Boolean);

      optRouteRef.current = [glow, line, ...wpMarkers];

      // Fit bounds to show full route
      if (coords.length > 1) {
        map.fitBounds(L.latLngBounds(coords), { padding: [60, 60] });
      }
    } catch (err) {
      console.error("Optimized route draw error:", err);
    }
  }, [optimizedRoute, mapReady]);

  // ── Restyle when layer changes ─────────────────────────────────────────
  useEffect(() => {
    if (!mapReady || !markersRef.current.length) return;
    markersRef.current.forEach(({ id, circle, label }) => {
      const zone = zonesRef.current.find((z) => z.id === id);
      if (!zone) return;
      const col = layerColor(zone, activeLayer || "PFZ Zones");
      circle.setStyle({ color: col.stroke, fillColor: col.fill });
      const el = label.getElement();
      if (el) {
        const zl = el.querySelector(".zone-label");
        if (zl) { zl.style.borderColor = col.stroke; zl.style.color = col.stroke; }
      }
    });
  }, [activeLayer, mapReady]);

  // ── FIX: Dynamic legend label ──────────────────────────────────────────
  const isGps = locationSource === "gps";
  const legendUserLabel = isGps ? "📍 You" : "⚓ Harbor";

  return (
    <div className="map-container">
      <div ref={mapRef} className="leaflet-map" />

      {/* Layer switcher */}
      <div className="layer-panel">
        {["PFZ Zones", "SST", "Chlorophyll", "Weather"].map((layer) => (
          <button
            key={layer}
            className={`layer-btn ${activeLayer === layer ? "active" : ""}`}
            onClick={() => onLayerChange && onLayerChange(layer)}
          >
            {layer}
          </button>
        ))}
      </div>

      {/* Legend */}
      {(() => {
        const cfg = LEGEND_CONFIG[activeLayer] || LEGEND_CONFIG["PFZ Zones"];
        return (
          <div className="map-legend">
            <div className="legend-title">{cfg.title}</div>
            {cfg.items.map((l) => (
              <div key={l.label} className="legend-row">
                <div className="legend-dot" style={{ background: l.color }} />
                <span>{l.label}</span>
              </div>
            ))}
            <div className="legend-row" style={{ marginTop: 8 }}>
              <div className="legend-dot" style={{ background: isGps ? "#06b6d4" : "#38bdf8" }} />
              <span>{legendUserLabel}</span>
            </div>
          </div>
        );
      })()}

      <style>{`
        .map-container {
          position: relative;
          height: 100%;
          width: 100%;
          border-radius: 12px;
          overflow: hidden;
        }
        
        .leaflet-map {
          height: 100%;
          width: 100%;
        }
        
        /* Leaflet popup overrides */
        .leaflet-popup-content-wrapper {
          background: #0b1220 !important;
          border: 1px solid rgba(56,189,248,0.25) !important;
          border-radius: 12px !important;
          box-shadow: 0 20px 60px rgba(0,0,0,0.6), 0 0 30px rgba(56,189,248,0.1) !important;
          padding: 0 !important;
        }
        
        .leaflet-popup-tip { background: #0b1220 !important; }
        
        .leaflet-popup-content {
          margin: 0 !important;
          width: auto !important;
        }
        
        .leaf-popup {
          padding: 0;
          min-width: 240px;
          font-family: 'Outfit', sans-serif;
          color: #e2e8f0;
        }
        
        .popup-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 14px 16px 10px;
          margin-bottom: 4px;
        }
        
        .popup-title {
          font-size: 14px;
          font-weight: 700;
          color: #f1f5f9;
          padding: 14px 16px 4px;
        }
        
        .port-popup .popup-title { padding-bottom: 10px; }
        
        .popup-badge {
          padding: 3px 8px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 700;
          font-family: 'Space Mono', monospace;
        }
        
        .popup-grid { padding: 0 16px 4px; }
        
        .popup-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 5px 0;
          border-bottom: 1px solid rgba(255,255,255,0.04);
          font-size: 12px;
        }
        
        .popup-row span:first-child { color: #64748b; }
        .popup-row span:last-child { color: #e2e8f0; font-weight: 500; }
        .popup-row .mono { font-family: 'Space Mono', monospace; font-size: 11px; }
        .safe-badge { color: #a3e635; font-weight: 700; }
        
        .transparency-panel {
          padding: 12px 16px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        
        .transparency-title {
          font-size: 10px;
          font-weight: 800;
          color: #64748b;
          letter-spacing: 0.5px;
          margin-bottom: 4px;
        }
        
        .transparency-item {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        
        .t-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
        }
        
        .t-label {
          font-size: 11px;
          color: #94a3b8;
          font-weight: 500;
        }
        
        .popup-btn {
          display: block;
          width: calc(100% - 32px);
          margin: 12px 16px 14px;
          padding: 9px 0;
          background: rgba(56,189,248,0.15);
          border: 1px solid rgba(56,189,248,0.3);
          border-radius: 8px;
          color: #38bdf8;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s;
        }
        
        .popup-btn:hover { background: rgba(56,189,248,0.25); }
        
        /* ── Harbor marker (⚓) ── */
        .port-marker {
          position: relative;
          width: 50px;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .port-pulse {
          position: absolute;
          width: 44px;
          height: 44px;
          border-radius: 50%;
          border: 2px solid #38bdf8;
          animation: portPulse 2s ease-out infinite;
        }
        
        @keyframes portPulse {
          0% { transform: scale(0.8); opacity: 0.8; }
          100% { transform: scale(1.6); opacity: 0; }
        }
        
        .port-inner {
          width: 34px;
          height: 34px;
          background: #38bdf8;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 16px;
          z-index: 1;
          box-shadow: 0 0 16px rgba(56,189,248,0.6);
        }

        /* ── GPS marker (📍) ── */
        .user-gps-marker {
          position: relative;
          width: 50px;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .gps-accuracy-ring {
          position: absolute;
          width: 48px;
          height: 48px;
          border-radius: 50%;
          background: rgba(6,182,212,0.08);
          border: 1px solid rgba(6,182,212,0.2);
        }

        .gps-pulse {
          position: absolute;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 2px solid #06b6d4;
          animation: gpsPulse 2s ease-out infinite;
        }

        @keyframes gpsPulse {
          0% { transform: scale(0.8); opacity: 0.8; }
          100% { transform: scale(2); opacity: 0; }
        }

        .gps-dot {
          width: 28px;
          height: 28px;
          background: #06b6d4;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          z-index: 1;
          box-shadow: 0 0 20px rgba(6,182,212,0.6);
        }
        
        /* ── Zone labels ── */
        .zone-label {
          background: rgba(11,18,32,0.9);
          border: 1.5px solid;
          border-radius: 8px;
          padding: 4px 8px;
          display: flex;
          flex-direction: column;
          align-items: center;
          backdrop-filter: blur(4px);
          pointer-events: none;
        }
        
        .zone-conf {
          font-family: 'Space Mono', monospace;
          font-size: 13px;
          font-weight: 700;
          line-height: 1.2;
        }
        
        .zone-id {
          font-size: 9px;
          opacity: 0.6;
          font-family: 'Space Mono', monospace;
        }
        
        .dest-marker {
          width: 44px;
          height: 44px;
          background: rgba(11,18,32,0.9);
          border: 2px solid;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          animation: destPulse 1.5s ease-in-out infinite;
        }
        
        @keyframes destPulse {
          0%,100% { transform: scale(1); }
          50% { transform: scale(1.12); }
        }
        
        .current-arrow {
          font-size: 16px;
          color: rgba(56,189,248,0.4);
          pointer-events: none;
        }
        
        .layer-panel {
          position: absolute;
          top: 12px;
          left: 12px;
          z-index: 1000;
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        
        .layer-btn {
          padding: 6px 12px;
          background: rgba(11,18,32,0.9);
          border: 1px solid rgba(56,189,248,0.2);
          border-radius: 20px;
          color: #94a3b8;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          font-family: 'Outfit', sans-serif;
          transition: all 0.2s;
          backdrop-filter: blur(8px);
        }
        
        .layer-btn.active, .layer-btn:hover {
          background: rgba(56,189,248,0.15);
          color: #38bdf8;
          border-color: #38bdf8;
        }
        
        .map-legend {
          position: absolute;
          bottom: 32px;
          left: 12px;
          z-index: 1000;
          background: rgba(11,18,32,0.9);
          border: 1px solid rgba(56,189,248,0.15);
          border-radius: 10px;
          padding: 12px 14px;
          font-family: 'Outfit', sans-serif;
          backdrop-filter: blur(8px);
        }
        
        .legend-title {
          font-size: 11px;
          font-weight: 700;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 8px;
        }
        
        .legend-row {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 11px;
          color: #94a3b8;
          margin-bottom: 4px;
        }
        
        .legend-dot {
          width: 10px;
          height: 10px;
          border-radius: 50%;
          flex-shrink: 0;
        }
      `}</style>
    </div>
  );
}
