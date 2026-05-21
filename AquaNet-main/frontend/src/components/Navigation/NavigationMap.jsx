import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, haversineKm, bearingDeg, bearingToCompass } from "../../context/LocationProvider";

/**
 * NavigationMap — Full-screen Leaflet navigation view
 * Shows route from current position to zone with live bearing/distance/ETA.
 * Has a "Simulate Trip" button for prototype demos.
 */
export default function NavigationMap({ zone, onClose }) {
  const { position } = useLocation();
  const mapRef = useRef(null);
  const leafletRef = useRef(null);
  const userMarkerRef = useRef(null);
  const routeRef = useRef(null);
  const [simulating, setSimulating] = useState(false);
  const [simPos, setSimPos] = useState(null);
  const [arrived, setArrived] = useState(false);
  const simRef = useRef(null);

  const currentPos = simPos || position;

  const distance = currentPos ? haversineKm(currentPos.lat, currentPos.lon, zone.lat, zone.lon) : 0;
  const bearing = currentPos ? bearingDeg(currentPos.lat, currentPos.lon, zone.lat, zone.lon) : 0;
  const compass = bearingToCompass(bearing);
  const etaHrs = distance / (8 * 1.852); // 8 knots in km/h
  const etaStr = etaHrs < 1 ? `${Math.round(etaHrs * 60)}m` : `${Math.floor(etaHrs)}h ${Math.round((etaHrs % 1) * 60)}m`;
  const speed = simulating? 8 : (currentPos?.speed ? (currentPos.speed * 1.944).toFixed(1) : 0);

  // ── Initialize Leaflet map ────────────────────────────────────────────
  useEffect(() => {
    if (leafletRef.current || !mapRef.current) return;

    const checkLeaflet = () => {
      if (!window.L) {
        setTimeout(checkLeaflet, 200);
        return;
      }
      const L = window.L;
      const startLat = position?.lat || 8.7642;
      const startLon = position?.lon || 78.1348;

      const map = L.map(mapRef.current, {
        center: [(startLat + zone.lat) / 2, (startLon + zone.lon) / 2],
        zoom: 9,
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 15, subdomains: "abcd",
      }).addTo(map);

      L.control.zoom({ position: "bottomright" }).addTo(map);

      // Route line
      const routeLine = L.polyline(
        [[startLat, startLon], [zone.lat, zone.lon]],
        { color: "#38bdf8", weight: 3, dashArray: "10 6", opacity: 0.8 }
      ).addTo(map);

      const glowLine = L.polyline(
        [[startLat, startLon], [zone.lat, zone.lon]],
        { color: "#38bdf830", weight: 10, opacity: 1 }
      ).addTo(map);

      routeRef.current = { line: routeLine, glow: glowLine };

      // Zone destination marker
      const zoneIcon = L.divIcon({
        html: `<div class="nav-dest-marker">
          <div class="nav-dest-pulse"></div>
          <div class="nav-dest-inner">🎯</div>
          <div class="nav-dest-label">${zone.name}</div>
        </div>`,
        className: "", iconSize: [120, 60], iconAnchor: [60, 30],
      });
      L.marker([zone.lat, zone.lon], { icon: zoneIcon }).addTo(map);

      // User marker
      const userIcon = L.divIcon({
        html: `<div class="nav-user-marker">
          <div class="nav-user-pulse"></div>
          <div class="nav-user-dot">🚢</div>
        </div>`,
        className: "", iconSize: [50, 50], iconAnchor: [25, 25],
      });
      const userMk = L.marker([startLat, startLon], { icon: userIcon }).addTo(map);
      userMarkerRef.current = userMk;

      // Fit bounds
      const bounds = L.latLngBounds([[startLat, startLon], [zone.lat, zone.lon]]);
      map.fitBounds(bounds, { padding: [80, 80] });

      leafletRef.current = map;
    };

    checkLeaflet();

    return () => {
      if (leafletRef.current) {
        leafletRef.current.remove();
        leafletRef.current = null;
      }
    };
  }, [zone]);

  // ── Update user marker when position changes ─────────────────────────
  useEffect(() => {
    if (!userMarkerRef.current || !currentPos) return;
    userMarkerRef.current.setLatLng([currentPos.lat, currentPos.lon]);

    // Update route line
    if (routeRef.current && leafletRef.current) {
      const coords = [[currentPos.lat, currentPos.lon], [zone.lat, zone.lon]];
      routeRef.current.line.setLatLngs(coords);
      routeRef.current.glow.setLatLngs(coords);
    }
  }, [currentPos, zone]);

  // ── Simulate trip ─────────────────────────────────────────────────────
  const startSimulation = useCallback(() => {
    if (!position) return;
    setSimulating(true);
    setArrived(false);

    const startLat = position.lat;
    const startLon = position.lon;
    const totalDist = haversineKm(startLat, startLon, zone.lat, zone.lon);
    const steps = 100;
    let step = 0;

    simRef.current = setInterval(() => {
      step++;
      const t = step / steps;
      if (t >= 1) {
        clearInterval(simRef.current);
        setSimPos({ lat: zone.lat, lon: zone.lon });
        setArrived(true);
        setSimulating(false);
        return;
      }

      // Simple linear interpolation (great circle approximation)
      const lat = startLat + (zone.lat - startLat) * t;
      const lon = startLon + (zone.lon - startLon) * t;
      setSimPos({ lat, lon });

      // Pan map to follow
      if (leafletRef.current) {
        leafletRef.current.panTo([lat, lon], { animate: true, duration: 0.3 });
      }
    }, 200); // ~20 seconds for full trip at 8x speed
  }, [position, zone]);

  const stopSimulation = () => {
    if (simRef.current) clearInterval(simRef.current);
    setSimulating(false);
    setSimPos(null);
  };

  // Cleanup sim on unmount
  useEffect(() => () => { if (simRef.current) clearInterval(simRef.current); }, []);

  // ── Progress percentage ────────────────────────────────────────────────
  const totalDist = position ? haversineKm(position.lat, position.lon, zone.lat, zone.lon) : 1;
  const progress = totalDist > 0 ? Math.max(0, Math.min(100, ((totalDist - distance) / totalDist) * 100)) : 0;

  return (
    <div className="navmap-overlay">
      {/* Map */}
      <div ref={mapRef} className="navmap-map" />

      {/* Back Button */}
      <button className="navmap-back" onClick={() => { stopSimulation(); onClose(); }}>
        ← Back to Zone
      </button>

      {/* Info Overlay */}
      <div className="navmap-hud">
        {/* Compass */}
        <div className="navmap-compass">
          <svg viewBox="0 0 120 120" className="compass-svg">
            <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="2" />
            <circle cx="60" cy="60" r="54" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="8 4" opacity="0.3" />
            {/* N E S W */}
            <text x="60" y="14" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="Space Mono">N</text>
            <text x="110" y="64" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="Space Mono">E</text>
            <text x="60" y="114" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="Space Mono">S</text>
            <text x="10" y="64" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="Space Mono">W</text>
            {/* Bearing arrow */}
            <g transform={`rotate(${bearing} 60 60)`}>
              <line x1="60" y1="60" x2="60" y2="20" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
              <polygon points="60,16 54,28 66,28" fill="#38bdf8" />
            </g>
            <circle cx="60" cy="60" r="4" fill="#38bdf8" />
          </svg>
          <div className="compass-bearing">{Math.round(bearing)}° {compass}</div>
        </div>

        {/* Stats */}
        <div className="navmap-stats">
          <div className="navstat">
            <span className="navstat-label">Distance</span>
            <span className="navstat-val">{distance.toFixed(1)} km</span>
          </div>
          <div className="navstat">
            <span className="navstat-label">ETA</span>
            <span className="navstat-val">{etaStr}</span>
          </div>
          <div className="navstat">
            <span className="navstat-label">Speed</span>
            <span className="navstat-val">{speed} kts</span>
          </div>
          <div className="navstat">
            <span className="navstat-label">Heading</span>
            <span className="navstat-val">{compass}</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="navmap-progress">
          <div className="navprog-label">
            <span>Trip Progress</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="navprog-track">
            <div className="navprog-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Destination */}
        <div className="navmap-dest">
          🎯 {zone.name} • {zone.species} • {zone.confidence}% confidence
        </div>

        {/* Sim controls */}
        <div className="navmap-controls">
          {!simulating && !arrived && (
            <button className="nav-sim-btn" onClick={startSimulation}>
              ▶ Simulate Trip (8× speed)
            </button>
          )}
          {simulating && (
            <button className="nav-sim-btn stop" onClick={stopSimulation}>
              ⏹ Stop Simulation
            </button>
          )}
          {arrived && (
            <div className="nav-arrived">
              🎉 Arrived at {zone.name}!
            </div>
          )}
        </div>
      </div>

      <style>{`
        .navmap-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: #05080f;
          display: flex;
          flex-direction: column;
        }

        .navmap-map { flex: 1; width: 100%; }

        .navmap-back {
          position: absolute;
          top: 16px;
          left: 16px;
          z-index: 10001;
          padding: 8px 16px;
          background: rgba(11,18,32,0.95);
          border: 1px solid rgba(56,189,248,0.3);
          border-radius: 8px;
          color: #38bdf8;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          backdrop-filter: blur(10px);
          transition: all 0.2s;
        }

        .navmap-back:hover { background: rgba(56,189,248,0.15); }

        .navmap-hud {
          position: absolute;
          bottom: 20px;
          left: 20px;
          right: 20px;
          z-index: 10001;
          background: rgba(11,18,32,0.95);
          border: 1px solid rgba(56,189,248,0.2);
          border-radius: 16px;
          padding: 20px;
          backdrop-filter: blur(20px);
          display: flex;
          align-items: center;
          gap: 20px;
        }

        /* Compass */
        .navmap-compass { flex-shrink: 0; width: 100px; text-align: center; }
        .compass-svg { width: 100px; height: 100px; }
        .compass-bearing {
          font-size: 14px;
          font-weight: 700;
          color: #38bdf8;
          font-family: 'Space Mono', monospace;
          margin-top: 4px;
        }

        /* Stats */
        .navmap-stats {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          flex: 1;
        }

        .navstat {
          background: rgba(5,8,15,0.5);
          border: 1px solid rgba(255,255,255,0.05);
          border-radius: 8px;
          padding: 10px 12px;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .navstat-label { font-size: 10px; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; }
        .navstat-val { font-size: 18px; font-weight: 800; color: #38bdf8; font-family: 'Space Mono', monospace; }

        /* Progress */
        .navmap-progress { flex: 1; }
        .navprog-label { display: flex; justify-content: space-between; font-size: 11px; color: #64748b; margin-bottom: 6px; }
        .navprog-track { height: 6px; background: rgba(255,255,255,0.06); border-radius: 3px; overflow: hidden; }
        .navprog-fill {
          height: 100%;
          background: linear-gradient(90deg, #38bdf8, #a3e635);
          border-radius: 3px;
          transition: width 0.5s ease;
          box-shadow: 0 0 10px rgba(56,189,248,0.5);
        }

        .navmap-dest {
          font-size: 11px;
          color: #64748b;
          text-align: center;
          padding-top: 4px;
        }

        .navmap-controls { text-align: center; }

        .nav-sim-btn {
          padding: 10px 20px;
          background: linear-gradient(135deg, #0ea5e9, #38bdf8);
          border: none;
          border-radius: 10px;
          color: white;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }

        .nav-sim-btn:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(56,189,248,0.3); }
        .nav-sim-btn.stop { background: linear-gradient(135deg, #dc2626, #f43f5e); }

        .nav-arrived {
          padding: 10px 20px;
          background: rgba(163,230,53,0.15);
          border: 1px solid rgba(163,230,53,0.3);
          border-radius: 10px;
          color: #a3e635;
          font-size: 14px;
          font-weight: 700;
          animation: arriveGlow 1s ease-in-out infinite alternate;
        }

        @keyframes arriveGlow { from { box-shadow: 0 0 10px rgba(163,230,53,0.2); } to { box-shadow: 0 0 30px rgba(163,230,53,0.4); } }

        /* Markers */
        .nav-user-marker {
          position: relative;
          width: 50px;
          height: 50px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .nav-user-pulse {
          position: absolute;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: 2px solid #38bdf8;
          animation: navUserPulse 2s ease-out infinite;
        }

        @keyframes navUserPulse {
          0% { transform: scale(0.8); opacity: 0.8; }
          100% { transform: scale(2); opacity: 0; }
        }

        .nav-user-dot {
          width: 34px; height: 34px;
          background: rgba(56,189,248,0.9);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
          z-index: 1;
          box-shadow: 0 0 20px rgba(56,189,248,0.6);
        }

        .nav-dest-marker {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }

        .nav-dest-pulse {
          width: 30px; height: 30px;
          border-radius: 50%;
          border: 2px solid #a3e635;
          animation: navUserPulse 2s ease-out infinite;
          position: absolute;
        }

        .nav-dest-inner {
          width: 30px; height: 30px;
          background: rgba(163,230,53,0.2);
          border: 2px solid #a3e635;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 14px;
          box-shadow: 0 0 16px rgba(163,230,53,0.4);
        }

        .nav-dest-label {
          font-size: 10px;
          color: #a3e635;
          font-weight: 700;
          font-family: 'Outfit', sans-serif;
          background: rgba(11,18,32,0.9);
          padding: 2px 8px;
          border-radius: 4px;
          white-space: nowrap;
        }

        @media (max-width: 768px) {
          .navmap-hud { flex-direction: column; gap: 12px; padding: 14px; }
          .navmap-compass { width: 80px; }
          .compass-svg { width: 80px; height: 80px; }
          .navmap-stats { grid-template-columns: 1fr 1fr; width: 100%; }
          .navstat-val { font-size: 14px; }
        }
      `}</style>
    </div>
  );
}
