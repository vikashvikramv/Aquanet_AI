import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { SSTChart, ChlorophyllChart, SpeciesChart, WeatherChart } from "../components/Charts/SSTChart";
import { useLocation, haversineKm, bearingDeg, bearingToCompass } from "../context/LocationProvider";
import HarborSelector from "../components/Navigation/HarborSelector";
import NavigationMap from "../components/Navigation/NavigationMap";

const ZONES_DATA = {
  Z001: { id: "Z001", name: "Gulf of Mannar North", lat: 9.18, lon: 79.45, confidence: 94, species: "Indian Oil Sardine", sst: 27.3, chlorophyll: 4.2, distance_km: 48, depth_m: "20-40", wind: "12 kts", wave: "1.2m", salinity: "32.8 PSU", current: "NE 1.2 kts", validUntil: "18 hrs", optimalTime: "05:30–08:00 IST" },
  Z002: { id: "Z002", name: "Palk Bay Central", lat: 10.02, lon: 79.88, confidence: 87, species: "Indian Mackerel", sst: 26.8, chlorophyll: 3.8, distance_km: 62, depth_m: "15-30", wind: "15 kts", wave: "1.5m", salinity: "33.2 PSU", current: "E 0.9 kts", validUntil: "24 hrs", optimalTime: "06:00–09:00 IST" },
  Z003: { id: "Z003", name: "Mannar Ridge", lat: 8.75, lon: 78.92, confidence: 79, species: "Yellowfin Tuna", sst: 28.1, chlorophyll: 2.9, distance_km: 95, depth_m: "40-80", wind: "18 kts", wave: "2.0m", salinity: "34.1 PSU", current: "SW 1.8 kts", validUntil: "12 hrs", optimalTime: "04:30–07:00 IST" },
  Z004: { id: "Z004", name: "Tuticorin Shelf", lat: 8.82, lon: 78.15, confidence: 91, species: "Banana Prawn", sst: 27.6, chlorophyll: 5.1, distance_km: 35, depth_m: "10-25", wind: "10 kts", wave: "0.9m", salinity: "32.1 PSU", current: "N 0.6 kts", validUntil: "36 hrs", optimalTime: "05:00–08:30 IST" },
  Z005: { id: "Z005", name: "Rameshwaram Banks", lat: 9.35, lon: 79.35, confidence: 83, species: "Indian Anchovy", sst: 27.1, chlorophyll: 3.5, distance_km: 41, depth_m: "15-35", wind: "14 kts", wave: "1.3m", salinity: "33.0 PSU", current: "NE 1.0 kts", validUntil: "20 hrs", optimalTime: "05:30–08:00 IST" },
};

const confColor = (c) => c >= 85 ? "#a3e635" : c >= 70 ? "#fbbf24" : "#f43f5e";

export default function ZoneDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const zone = ZONES_DATA[id] || ZONES_DATA["Z001"];
  const [saved, setSaved] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [showNav, setShowNav] = useState(false);
  const cc = confColor(zone.confidence);

  // GPS-aware calculations
  const { position, source, selectedHarbor, getDistanceTo, getBearingTo } = useLocation();
  const liveDistance = position ? haversineKm(position.lat, position.lon, zone.lat, zone.lon) : zone.distance_km;
  const liveBearing = position ? bearingDeg(position.lat, position.lon, zone.lat, zone.lon) : 0;
  const liveCompass = bearingToCompass(liveBearing);
  const tripTime = Math.round(liveDistance / 14.8 * 10) / 10;
  const fuelEst = Math.round(liveDistance * 0.85);
  const fromLabel = source === "gps" ? `Your Location (${position?.lat.toFixed(4)}°N)` : selectedHarbor?.name || "Tuticorin Harbor";

  return (
    <div className="zd-root">
      {/* Navigation Map (full-screen overlay) */}
      {showNav && <NavigationMap zone={zone} onClose={() => setShowNav(false)} />}

      {/* Header */}
      <div className="zd-header">
        <div className="zd-nav">
          <button className="back-btn" onClick={() => navigate("/dashboard")}>
            ← Dashboard
          </button>
          <div className="zd-breadcrumb">
            <span>Fishing Zones</span>
            <span className="bc-sep">›</span>
            <span>{zone.name}</span>
          </div>
        </div>
        <div className="zd-actions">
          <button className={`action-btn ${saved ? "saved" : ""}`} onClick={() => setSaved(!saved)}>
            {saved ? "★ Saved" : "☆ Save Zone"}
          </button>
          <button className="action-btn primary">📱 Share via SMS</button>
          <button className="action-btn primary" onClick={() => navigate("/dashboard")}>
            🗺️ View on Map
          </button>
        </div>
      </div>

      <div className="zd-body">
        {/* Zone hero */}
        <div className="zone-hero">
          <div className="zh-left">
            <div className="zh-id" style={{ color: cc }}>Zone {zone.id}</div>
            <h1 className="zh-name">{zone.name}</h1>
            <div className="zh-coords">
              📍 {zone.lat}°N, {zone.lon}°E
            </div>
            <div className="zh-tags">
              <span className="zh-tag" style={{ background: cc + "20", color: cc, borderColor: cc + "40" }}>
                {zone.confidence >= 85 ? "🟢" : zone.confidence >= 70 ? "🟡" : "🔴"} {zone.confidence}% Confidence
              </span>
              <span className="zh-tag">🐟 {zone.species}</span>
              <span className="zh-tag">📏 {zone.depth_m} m depth</span>
              <span className="zh-tag">⏰ Valid {zone.validUntil}</span>
            </div>
          </div>
          <div className="zh-right">
            <div className="conf-ring">
              <svg viewBox="0 0 120 120" className="conf-svg">
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                <circle
                  cx="60" cy="60" r="52"
                  fill="none"
                  stroke={cc}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 52 * zone.confidence / 100} ${2 * Math.PI * 52}`}
                  transform="rotate(-90 60 60)"
                  style={{ filter: `drop-shadow(0 0 8px ${cc})` }}
                />
                <text x="60" y="55" textAnchor="middle" fill={cc} fontSize="24" fontWeight="800" fontFamily="Space Mono">{zone.confidence}%</text>
                <text x="60" y="72" textAnchor="middle" fill="#475569" fontSize="9" fontFamily="Outfit">AI CONFIDENCE</text>
              </svg>
            </div>
          </div>
        </div>

        {/* Stat strip */}
        <div className="stat-strip">
          {[
            { icon: "🌡️", label: "Sea Surface Temp", val: `${zone.sst}°C`, note: "Optimal range 26–29°C" },
            { icon: "🌿", label: "Chlorophyll-a", val: `${zone.chlorophyll} mg/m³`, note: "High productivity" },
            { icon: "🧂", label: "Salinity", val: zone.salinity, note: "Normal oceanic range" },
            { icon: "🌊", label: "Wave Height", val: zone.wave, note: "Conditions" },
            { icon: "💨", label: "Wind Speed", val: zone.wind, note: "Surface conditions" },
            { icon: "🔄", label: "Current", val: zone.current, note: "Drift direction" },
          ].map((s) => (
            <div key={s.label} className="stat-tile">
              <span className="st-icon">{s.icon}</span>
              <span className="st-val">{s.val}</span>
              <span className="st-label">{s.label}</span>
              <span className="st-note">{s.note}</span>
            </div>
          ))}
        </div>

        {/* Route card — now GPS-aware */}
        <div className="route-card">
          <div className="rc-origin">
            <HarborSelector compact />
          </div>
          <div className="rc-header">
            <div>
              <div className="rc-title">Optimal Route from {fromLabel}</div>
              <div className="rc-sub">Recommended departure: {zone.optimalTime}</div>
            </div>
            <div className="rc-stats">
              <div className="rc-stat">
                <span className="rcs-val">{Math.round(liveDistance)} km</span>
                <span className="rcs-label">Distance</span>
              </div>
              <div className="rc-stat">
                <span className="rcs-val">{tripTime} hrs</span>
                <span className="rcs-label">Travel Time</span>
              </div>
              <div className="rc-stat">
                <span className="rcs-val">~{fuelEst}L</span>
                <span className="rcs-label">Fuel Est.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Panel */}
        <div className="nav-panel">
          <div className="nav-panel-header">
            <span className="nav-panel-title">🧭 Navigation</span>
            <button className="nav-start-btn" onClick={() => setShowNav(true)}>
              🧭 Start Navigation
            </button>
          </div>
          <div className="nav-panel-grid">
            {/* Mini compass */}
            <div className="nav-mini-compass">
              <svg viewBox="0 0 80 80" className="mini-compass-svg">
                <circle cx="40" cy="40" r="36" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="2" />
                <text x="40" y="10" textAnchor="middle" fill="#475569" fontSize="8" fontFamily="Space Mono">N</text>
                <text x="74" y="43" textAnchor="middle" fill="#475569" fontSize="8" fontFamily="Space Mono">E</text>
                <text x="40" y="78" textAnchor="middle" fill="#475569" fontSize="8" fontFamily="Space Mono">S</text>
                <text x="6" y="43" textAnchor="middle" fill="#475569" fontSize="8" fontFamily="Space Mono">W</text>
                <g transform={`rotate(${liveBearing} 40 40)`}>
                  <line x1="40" y1="40" x2="40" y2="14" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
                  <polygon points="40,11 36,20 44,20" fill="#38bdf8" />
                </g>
                <circle cx="40" cy="40" r="3" fill="#38bdf8" />
              </svg>
            </div>
            <div className="nav-info-col">
              <div className="nav-info-row">
                <span className="nav-info-label">Bearing</span>
                <span className="nav-info-val">{Math.round(liveBearing)}° {liveCompass}</span>
              </div>
              <div className="nav-info-row">
                <span className="nav-info-label">Distance</span>
                <span className="nav-info-val">{liveDistance.toFixed(1)} km</span>
              </div>
              <div className="nav-info-row">
                <span className="nav-info-label">ETA (8 kts)</span>
                <span className="nav-info-val">{tripTime} hrs</span>
              </div>
              <div className="nav-info-row">
                <span className="nav-info-label">Fuel Est.</span>
                <span className="nav-info-val">~{fuelEst} L</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="tab-bar">
          {["overview", "oceanography", "species", "weather", "history"].map((tab) => (
            <button
              key={tab}
              className={`tab-btn ${activeTab === tab ? "active" : ""}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <div className="charts-grid">
            <div className="chart-card">
              <div className="cc-header">
                <div className="cc-title">Sea Surface Temperature (7-day)</div>
                <div className="cc-badge sst">SST</div>
              </div>
              <SSTChart />
            </div>
            <div className="chart-card">
              <div className="cc-header">
                <div className="cc-title">Chlorophyll-a Concentration (7-day)</div>
                <div className="cc-badge chl">Chl-a</div>
              </div>
              <ChlorophyllChart />
            </div>
            <div className="chart-card">
              <div className="cc-header">
                <div className="cc-title">Species Probability Breakdown</div>
                <div className="cc-badge ai">AI Model</div>
              </div>
              <SpeciesChart />
            </div>
            <div className="chart-card">
              <div className="cc-header">
                <div className="cc-title">Wind Speed & Wave Height Forecast</div>
                <div className="cc-badge wx">Weather</div>
              </div>
              <WeatherChart />
            </div>
          </div>
        )}

        {activeTab === "oceanography" && (
          <div className="info-section">
            <div className="info-card">
              <h3 className="info-title">🌊 Oceanographic Analysis</h3>
              <div className="info-body">
                <p>The <strong>{zone.name}</strong> zone currently shows optimal conditions for <strong>{zone.species}</strong> based on multi-parameter satellite analysis.</p>
                <div className="info-grid">
                  <div className="info-row"><span>SST Gradient</span><span className="good">Favorable thermal front detected 2.3 km NE</span></div>
                  <div className="info-row"><span>Bloom Status</span><span className="good">Active chlorophyll bloom — Day 3 of 8</span></div>
                  <div className="info-row"><span>Eddy Activity</span><span className="neutral">Weak cyclonic eddy 15 km offshore</span></div>
                  <div className="info-row"><span>Mixed Layer Depth</span><span className="neutral">42m — Nutrient upwelling possible</span></div>
                  <div className="info-row"><span>Sea Surface Height</span><span className="good">+0.12m anomaly — Convergence zone</span></div>
                  <div className="info-row"><span>Thermocline Depth</span><span className="neutral">35m — Below recommended trawl depth</span></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "species" && (
          <div className="info-section">
            <div className="info-card">
              <h3 className="info-title">🐟 Species Intelligence</h3>
              <div className="species-grid">
                {[
                  { name: "Indian Oil Sardine", prob: 78, notes: "Peak season, shoaling near surface 10–20m", status: "primary" },
                  { name: "Indian Mackerel", prob: 42, notes: "Present in deeper water 30–40m", status: "secondary" },
                  { name: "Yellowfin Tuna", prob: 28, notes: "Occasional sightings — deeper trawl needed", status: "low" },
                  { name: "Banana Prawn", prob: 35, notes: "Bottom-dwelling, night fishing optimal", status: "secondary" },
                  { name: "Indian Anchovy", prob: 55, notes: "Schools detected, baitfish present", status: "secondary" },
                ].map((sp) => (
                  <div key={sp.name} className="species-card">
                    <div className="sp-header">
                      <span className="sp-name">{sp.name}</span>
                      <span className={`sp-status ${sp.status}`}>{sp.status.toUpperCase()}</span>
                    </div>
                    <div className="sp-bar-track">
                      <div className="sp-bar-fill" style={{ width: `${sp.prob}%` }} />
                    </div>
                    <div className="sp-meta">
                      <span>{sp.prob}% probability</span>
                      <span>{sp.notes}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {(activeTab === "weather" || activeTab === "history") && (
          <div className="info-section">
            <div className="info-card">
              <h3 className="info-title">{activeTab === "weather" ? "🌤️ Weather & Safety" : "📊 Historical Performance"}</h3>
              <div className="info-body">
                {activeTab === "weather" ? (
                  <div className="info-grid">
                    <div className="info-row"><span>Wind Speed</span><span className="good">{zone.wind} — Safe conditions</span></div>
                    <div className="info-row"><span>Wave Height</span><span className={parseFloat(zone.wave) > 1.8 ? "warn" : "good"}>{zone.wave} — {parseFloat(zone.wave) > 1.8 ? "Caution" : "Safe"}</span></div>
                    <div className="info-row"><span>Visibility</span><span className="good">&gt;10 km — Excellent</span></div>
                    <div className="info-row"><span>Rain Probability</span><span className="neutral">12% — Low risk</span></div>
                    <div className="info-row"><span>Cyclone Watch</span><span className="good">None active in 500 km radius</span></div>
                    <div className="info-row"><span>Coast Guard Advisory</span><span className="good">Green flag — All vessels permitted</span></div>
                  </div>
                ) : (
                  <div className="info-grid">
                    <div className="info-row"><span>Avg Monthly Catch</span><span className="good">380 kg / trip (last 12 months)</span></div>
                    <div className="info-row"><span>Trip Success Rate</span><span className="good">82% of recorded trips</span></div>
                    <div className="info-row"><span>Best Season</span><span className="neutral">Oct–Feb (Northeast Monsoon)</span></div>
                    <div className="info-row"><span>AI Prediction Accuracy</span><span className="good">88% vs actual catch (validated)</span></div>
                    <div className="info-row"><span>Total Trips Logged</span><span className="neutral">247 trips (2019–2024)</span></div>
                    <div className="info-row"><span>Avg Fuel per Trip</span><span className="good">42L (34% below unguided)</span></div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        
        .zd-root {
          min-height: 100vh;
          background: #05080f;
          font-family: 'Outfit', sans-serif;
          color: #e2e8f0;
        }
        
        .zd-header {
          background: rgba(11,18,32,0.95);
          border-bottom: 1px solid rgba(56,189,248,0.12);
          padding: 12px 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          position: sticky;
          top: 0;
          z-index: 100;
          backdrop-filter: blur(20px);
        }
        
        .zd-nav { display: flex; align-items: center; gap: 12px; }
        
        .back-btn {
          padding: 7px 14px;
          background: rgba(56,189,248,0.08);
          border: 1px solid rgba(56,189,248,0.2);
          border-radius: 8px;
          color: #38bdf8;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }
        
        .back-btn:hover { background: rgba(56,189,248,0.15); }
        
        .zd-breadcrumb { font-size: 13px; color: #475569; display: flex; gap: 6px; }
        .bc-sep { color: #2d3748; }
        
        .zd-actions { display: flex; gap: 8px; }
        
        .action-btn {
          padding: 7px 16px;
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,0.08);
          background: rgba(255,255,255,0.04);
          color: #94a3b8;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }
        
        .action-btn.primary {
          background: rgba(56,189,248,0.1);
          border-color: rgba(56,189,248,0.25);
          color: #38bdf8;
        }
        
        .action-btn.saved { background: rgba(163,230,53,0.1); border-color: rgba(163,230,53,0.25); color: #a3e635; }
        
        .zd-body { padding: 24px; display: flex; flex-direction: column; gap: 20px; max-width: 1400px; margin: 0 auto; }
        
        .zone-hero {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          background: rgba(11,18,32,0.8);
          border: 1px solid rgba(56,189,248,0.12);
          border-radius: 16px;
          padding: 28px;
        }
        
        .zh-id { font-size: 12px; font-family: 'Space Mono', monospace; font-weight: 700; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 1px; }
        .zh-name { font-size: 28px; font-weight: 800; color: #f1f5f9; letter-spacing: -0.5px; margin-bottom: 6px; }
        .zh-coords { font-size: 13px; color: #475569; font-family: 'Space Mono', monospace; margin-bottom: 14px; }
        
        .zh-tags { display: flex; flex-wrap: wrap; gap: 8px; }
        
        .zh-tag {
          padding: 4px 12px;
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 20px;
          font-size: 12px;
          color: #94a3b8;
        }
        
        .conf-ring { width: 120px; height: 120px; }
        .conf-svg { width: 100%; height: 100%; }
        
        .stat-strip {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 10px;
        }
        
        .stat-tile {
          background: rgba(11,18,32,0.8);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 12px;
          padding: 16px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          text-align: center;
        }
        
        .st-icon { font-size: 22px; }
        .st-val { font-size: 16px; font-weight: 700; color: #38bdf8; font-family: 'Space Mono', monospace; }
        .st-label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.3px; }
        .st-note { font-size: 10px; color: #334155; }
        
        .route-card {
          background: linear-gradient(135deg, rgba(56,189,248,0.06), rgba(45,212,191,0.04));
          border: 1px solid rgba(56,189,248,0.2);
          border-radius: 14px;
          padding: 20px 24px;
        }
        
        .rc-origin { margin-bottom: 12px; }
        .rc-header { display: flex; justify-content: space-between; align-items: center; }
        .rc-title { font-size: 16px; font-weight: 700; color: #f1f5f9; margin-bottom: 4px; }
        .rc-sub { font-size: 13px; color: #64748b; }
        .rc-stats { display: flex; gap: 24px; }

        /* Navigation Panel */
        .nav-panel {
          background: linear-gradient(135deg, rgba(56,189,248,0.06), rgba(45,212,191,0.04));
          border: 1px solid rgba(56,189,248,0.2);
          border-radius: 14px;
          padding: 16px 20px;
        }

        .nav-panel-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 14px;
        }

        .nav-panel-title {
          font-size: 14px;
          font-weight: 700;
          color: #e2e8f0;
        }

        .nav-start-btn {
          padding: 8px 18px;
          background: linear-gradient(135deg, #0ea5e9, #38bdf8);
          border: none;
          border-radius: 8px;
          color: white;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s;
        }

        .nav-start-btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(56,189,248,0.3);
        }

        .nav-panel-grid {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .nav-mini-compass { flex-shrink: 0; }
        .mini-compass-svg { width: 80px; height: 80px; }

        .nav-info-col { flex: 1; display: flex; flex-direction: column; gap: 6px; }

        .nav-info-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 6px 12px;
          background: rgba(5,8,15,0.4);
          border-radius: 6px;
        }

        .nav-info-label { font-size: 12px; color: #475569; }
        .nav-info-val { font-size: 13px; font-weight: 700; color: #38bdf8; font-family: 'Space Mono', monospace; }
        
        .rc-stat { display: flex; flex-direction: column; align-items: center; gap: 2px; }
        .rcs-val { font-size: 20px; font-weight: 800; color: #38bdf8; font-family: 'Space Mono', monospace; }
        .rcs-label { font-size: 11px; color: #475569; text-transform: uppercase; }
        
        .tab-bar { display: flex; gap: 4px; border-bottom: 1px solid rgba(255,255,255,0.06); }
        
        .tab-btn {
          padding: 10px 20px;
          border: none;
          background: transparent;
          color: #475569;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          border-bottom: 2px solid transparent;
          transition: all 0.2s;
          text-transform: capitalize;
        }
        
        .tab-btn.active { color: #38bdf8; border-bottom-color: #38bdf8; }
        
        .charts-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
        
        .chart-card {
          background: rgba(11,18,32,0.8);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 12px;
          padding: 18px;
        }
        
        .cc-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .cc-title { font-size: 13px; font-weight: 600; color: #94a3b8; }
        
        .cc-badge {
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 700;
          font-family: 'Space Mono', monospace;
        }
        
        .cc-badge.sst { background: rgba(56,189,248,0.15); color: #38bdf8; }
        .cc-badge.chl { background: rgba(45,212,191,0.15); color: #2dd4bf; }
        .cc-badge.ai { background: rgba(163,230,53,0.15); color: #a3e635; }
        .cc-badge.wx { background: rgba(251,191,36,0.15); color: #fbbf24; }
        
        .info-section { display: flex; flex-direction: column; gap: 16px; }
        
        .info-card {
          background: rgba(11,18,32,0.8);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 12px;
          padding: 20px;
        }
        
        .info-title { font-size: 16px; font-weight: 700; color: #f1f5f9; margin-bottom: 16px; }
        .info-body p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin-bottom: 16px; }
        .info-body strong { color: #38bdf8; }
        
        .info-grid { display: flex; flex-direction: column; gap: 8px; }
        
        .info-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 14px;
          background: rgba(5,8,15,0.5);
          border-radius: 8px;
          font-size: 13px;
        }
        
        .info-row span:first-child { color: #64748b; }
        .info-row .good { color: #a3e635; font-weight: 600; }
        .info-row .warn { color: #fbbf24; font-weight: 600; }
        .info-row .neutral { color: #94a3b8; }
        
        .species-grid { display: flex; flex-direction: column; gap: 10px; }
        
        .species-card {
          background: rgba(5,8,15,0.5);
          border: 1px solid rgba(255,255,255,0.04);
          border-radius: 10px;
          padding: 14px;
        }
        
        .sp-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .sp-name { font-size: 14px; font-weight: 600; color: #e2e8f0; }
        
        .sp-status {
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 700;
          font-family: 'Space Mono', monospace;
        }
        
        .sp-status.primary { background: rgba(163,230,53,0.15); color: #a3e635; }
        .sp-status.secondary { background: rgba(56,189,248,0.12); color: #38bdf8; }
        .sp-status.low { background: rgba(100,116,139,0.15); color: #64748b; }
        
        .sp-bar-track { height: 6px; background: rgba(255,255,255,0.05); border-radius: 3px; overflow: hidden; margin-bottom: 6px; }
        .sp-bar-fill { height: 100%; background: linear-gradient(90deg, #38bdf860, #38bdf8); border-radius: 3px; }
        
        .sp-meta { display: flex; justify-content: space-between; font-size: 11px; color: #475569; }
        
        @media (max-width: 900px) {
          .charts-grid { grid-template-columns: 1fr; }
          .stat-strip { grid-template-columns: repeat(3, 1fr); }
          .rc-header { flex-direction: column; gap: 12px; align-items: flex-start; }
        }
      `}</style>
    </div>
  );
}
