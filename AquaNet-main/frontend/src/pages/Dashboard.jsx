import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useStore } from "../store/useStore";
import FishingMap from "../components/Map/FishingMap";
import KPICard from "../components/Dashboard/KPICard";
import { SSTChart, ChlorophyllChart } from "../components/Charts/SSTChart";
import { haversineKm } from "../utils/geoUtils";
import { weatherAPI } from "../services/api";

// Normalize zone data from backend to match expected shape
const normalizeZone = (z) => ({
  id: z?.id || "N/A",
  name: z?.name || "Unnamed Zone",
  lat: Number(z?.lat || 0),
  lon: Number(z?.lon || 0),
  confidence: z?.confidence_pct != null
    ? Math.round(z?.confidence_pct)
    : z?.confidence != null
      ? (z?.confidence > 1 ? Math.round(z?.confidence) : Math.round(z?.confidence * 100))
      : 0,
  species: z?.primary_species || z?.species || "Unknown",
  sst: z?.sst ?? 0,
  chlorophyll: z?.chlorophyll ?? 0,
  distance_km: z?.distance_km ?? 0,
  depth_m: z?.depth_range || z?.depth_m || "N/A",
  status: (z?.status === "active" || z?.status === "safe") ? "safe" : z?.status || "safe",
  wave_height: z?.wave_height,
  wind_speed: z?.wind_speed,
  weather_source: z?.weather_source,
  zone_tier: z?.zone_tier,
  valid_hours: z?.valid_hours,
});

const DATA_SOURCES = [
  { name:"INSAT-3D Satellite", icon:"🛰️", status:"online", updated:"2 min ago", quality:98 },
  { name:"Sentinel-1 SAR", icon:"📡", status:"online", updated:"14 min ago", quality:94 },
  { name:"IMD Weather API", icon:"🌤️", status:"online", updated:"5 min ago", quality:99 },
  { name:"CMEMS Oceanographic", icon:"🌊", status:"syncing", updated:"1 hr ago", quality:87 },
];

const INITIAL_FEED = [
  { id:1, time:"06:42", type:"satellite", icon:"🛰️", msg:"INSAT-3D SST pass completed — Gulf of Mannar sector updated", color:"#38bdf8" },
  { id:2, time:"06:38", type:"ai", icon:"🤖", msg:"AI model re-evaluated Z001 — confidence raised to 94% (↑3%)", color:"#2dd4bf" },
  { id:3, time:"06:30", type:"weather", icon:"🌤️", msg:"IMD forecast: Fair conditions all zones. SW swell 1.2m.", color:"#fbbf24" },
  { id:4, time:"06:15", type:"alert", icon:"⚠️", msg:"Z003 depth upgrade recommended — trawl at 50-60m for Tuna", color:"#f43f5e" },
  { id:5, time:"06:00", type:"satellite", icon:"🛰️", msg:"Chlorophyll bloom detected: Tuticorin Shelf (+0.8 mg/m³ 24hr)", color:"#38bdf8" },
];

const confColor = (c) => {
  if (c >= 85) return { text:"#a3e635", bg:"rgba(163,230,53,0.1)", label:"HIGH" };
  if (c >= 70) return { text:"#fbbf24", bg:"rgba(251,191,36,0.1)", label:"MED" };
  return { text:"#f43f5e", bg:"rgba(244,63,94,0.1)", label:"LOW" };
};

const getSafetyLabel = (wave, wind) => {
  if (wave > 2.5 || wind > 25) return { label:"RESTRICTED", color:"#f43f5e", bg:"rgba(244,63,94,0.12)" };
  if (wave > 1.5 || wind > 18) return { label:"CAUTION", color:"#fbbf24", bg:"rgba(251,191,36,0.12)" };
  return { label:"SAFE", color:"#a3e635", bg:"rgba(163,230,53,0.12)" };
};

// ── Components ─────────────────────────────────────────────────────────────

const DashboardLoading = () => (
  <div style={{ height:"100vh", background:"#0f172a", display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:20 }}>
    <div className="spinner" style={{ width:40, height:40, border:"3px solid rgba(255,255,255,0.1)", borderTopColor:"#38bdf8", borderRadius:"50%", animation:"spin 1s linear infinite" }} />
    <div style={{ color:"#38bdf8", fontSize:"0.9rem", fontWeight:500, letterSpacing:"1px" }}>INITIALIZING OCEAN INTELLIGENCE...</div>
    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
  </div>
);

const DashboardError = ({ msg, onRetry }) => (
  <div style={{ height:"100vh", background:"#0f172a", display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:20, padding:20, textAlign:"center" }}>
    <div style={{ fontSize:40 }}>⚠️</div>
    <div style={{ color:"#f43f5e", fontWeight:600 }}>SYSTEM SYNC ERROR</div>
    <div style={{ color:"#94a3b8", maxWidth:400 }}>{msg || "We couldn't connect to the backend services. Please check your connection."}</div>
    <button onClick={onRetry} style={{ padding:"10px 24px", background:"rgba(244,63,94,0.1)", border:"1px solid #f43f5e", color:"#f43f5e", borderRadius:8, cursor:"pointer" }}>Retry Connection</button>
  </div>
);

const WeatherSkeleton = () => (
  <div style={{ display:"flex", gap:10, padding:"0 4px" }}>
    {[1, 2, 3].map(i => (
      <div key={i} style={{ flex:1, height:40, background:"rgba(255,255,255,0.03)", borderRadius:6, animation:"pulse 1.5s ease-in-out infinite" }} />
    ))}
    <style>{`@keyframes pulse { 0%,100% { opacity: 0.3; } 50% { opacity: 0.7; } }`}</style>
  </div>
);

// ── Main Dashboard ─────────────────────────────────────────────────────────────
export default function Dashboard() {
  const navigate = useNavigate();
  const { 
    user, logout, zones: rawZones, zonesLoading, fetchZones, zonesError,
    resolvedLocation, updatePort, fetchTripsAnalytics,
    route, routeLoading, routeError, fetchRoute,
    initLocation, portLocation, userLocation, locationSource
  } = useStore();

  // Normalize raw API zones and compute live distances from resolved position
  const ZONES = useMemo(() => {
    if (!rawZones) return [];
    const normalized = rawZones.map(z => normalizeZone(z));
    if (resolvedLocation?.lat != null && resolvedLocation?.lon != null) {
      return normalized.map(z => ({
        ...z,
        distance_km: Math.round(haversineKm(resolvedLocation.lat, resolvedLocation.lon, z.lat, z.lon)),
      }));
    }
    return normalized;
  }, [rawZones, resolvedLocation]);

  const [currentTime, setCurrentTime] = useState(new Date());
  const [nextPass, setNextPass] = useState(143);
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState(false);
  const [showRoutePanel, setShowRoutePanel] = useState(false);
  const [sidePanel, setSidePanel] = useState("zones");
  const [selectedZone, setSelectedZone] = useState(null);
  const [feedItems, setFeedItems] = useState(INITIAL_FEED);
  const [activeLayer, setActiveLayer] = useState("PFZ Zones");
  const feedRef = useRef(null);

  const avatarInitials = user?.username 
    ? user.username.slice(0, 2).toUpperCase() 
    : "U";

  const handleLogout = () => { logout(); navigate("/"); };

  // ── Fetch live weather ──────────────────────────────────────────────────────
  const fetchWeather = useCallback(async () => {
    if (!resolvedLocation?.lat || !resolvedLocation?.lon) return;
    try {
      setWeatherLoading(true);
      const { data } = await weatherAPI.getCurrent(resolvedLocation.lat, resolvedLocation.lon);
      setWeather(data);
      setWeatherError(false);
    } catch (err) {
      console.warn("Weather fetch failed:", err);
      setWeatherError(true);
    } finally {
      setWeatherLoading(false);
    }
  }, [resolvedLocation]);

  // Initial Sync
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        await initLocation();
      } catch (err) { console.error("Localization failed:", err); }
      if (cancelled) return;
      fetchZones();
      fetchTripsAnalytics();
    };
    run();

    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    const p = setInterval(() => setNextPass((prev) => (prev > 0 ? prev - 1 : 180)), 60000);
    const z = setInterval(() => fetchZones(), 300000);

    return () => {
      cancelled = true;
      clearInterval(t);
      clearInterval(p);
      clearInterval(z);
    };
  }, [initLocation, fetchZones, fetchTripsAnalytics]);

  useEffect(() => {
    fetchWeather();
  }, [fetchWeather]);

  // ── UI Components ─────────────────────────────────────────────────────────

  const LocationSourceBadge = () => {
    const isGPS = locationSource === "gps";
    const portName = portLocation?.portName || "Tuticorin";
    return (
      <div className="location-badge" style={{
        display: "flex", alignItems: "center", gap: "8px", padding: "6px 14px",
        borderRadius: "20px", background: isGPS ? "rgba(56, 189, 248, 0.15)" : "rgba(163, 230, 53, 0.15)",
        border: `1px solid ${isGPS ? "#38bdf850" : "#a3e63550"}`,
        color: isGPS ? "#38bdf8" : "#a3e635", fontSize: "0.8rem", fontWeight: "600",
        backdropFilter: "blur(10px)", margin: "0 10px"
      }}>
        <span>{isGPS ? "📍 GPS Active" : `⚓ ${portName} Port`}</span>
      </div>
    );
  };

  const HarborWarning = () => {
    if (locationSource !== "gps" || !userLocation || !portLocation) return null;
    const dist = haversineKm(userLocation.lat, userLocation.lon, portLocation.lat, portLocation.lon);
    if (dist <= 50) return null;
    return (
      <div className="harbor-alert" style={{
        margin: "12px 20px", padding: "12px 16px", borderRadius: "12px",
        background: "rgba(244, 63, 94, 0.1)", border: "1px solid rgba(244, 63, 94, 0.3)",
        color: "#f43f5e", display: "flex", alignItems: "center", gap: "10px", fontSize: "0.85rem"
      }}>
        <span>⚠️</span>
        <p><strong>You are {Math.round(dist)}km from harbor</strong> — Ensure port sync is updated.</p>
      </div>
    );
  };

  // Safe checks for globals
  if (!resolvedLocation && !zonesError) return <DashboardLoading />;
  if (zonesError) return <DashboardError msg={zonesError} onRetry={fetchZones} />;

  const portName = portLocation?.portName || "Port";
  const formatTime = d => d.toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:false });
  const formatDate = d => d.toLocaleDateString("en-IN", { weekday:"short", day:"numeric", month:"short" });

  const safeZones = ZONES.filter(z => z.status === "safe").length;
  const avgConfidence = ZONES.length > 0 ? Math.round(ZONES.reduce((s, z) => s + z.confidence, 0) / ZONES.length) : 0;

  return (
    <div className="dash-root">
      <nav className="dash-nav">
        <div className="nav-left">
          <div className="nav-logo" onClick={() => navigate("/")} style={{ cursor:"pointer" }}><span className="logo-dot" /><span className="logo-text">AquaNet<span>AI</span></span></div>
          <div className="nav-divider" />
          <div className="nav-links">
            <Link to="/dashboard" className="nav-link active">🗺️ Map</Link>
            <Link to="/trips" className="nav-link">✈️ Trips</Link>
            <Link to="/alerts" className="nav-link">🔔 Alerts</Link>
          </div>
          <LocationSourceBadge />
        </div>

        <div className="nav-center">
          <div className="nav-time"><span className="time-val">{formatTime(currentTime)}</span><span className="time-ist">IST</span></div>
          <div className="nav-date">{formatDate(currentTime)}</div>
        </div>

        <div className="nav-right">
          <select 
            value={portName} 
            onChange={(e) => updatePort(e.target.value)}
            className="port-select"
            style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "white", borderRadius: "8px", padding: "4px 8px", fontSize: "0.8rem" }}
          >
            <option value="Tuticorin">Tuticorin</option>
            <option value="Rameshwaram">Rameshwaram</option>
            <option value="Nagapattinam">Nagapattinam</option>
          </select>
          <div className="nav-pill"><span className="pill-dot green" /><span>Pass: {Math.floor(nextPass/60)}h {nextPass%60}m</span></div>
          <div className="nav-user-info hide-mobile">
            <div className="nav-avatar">{avatarInitials}</div>
            <div className="nav-user-text">
              <div className="nav-user-name">{user?.username || "Fisherman"}</div>
              <div className="nav-user-role">{user?.role || "Vessel Operator"}</div>
            </div>
          </div>
          <button className="nav-logout-btn" onClick={handleLogout}>Logout</button>
        </div>
      </nav>

      <div className="dash-body">
        <HarborWarning />
        <div className="kpi-row">
          <KPICard icon="🎯" title="Active Zones" value={safeZones} unit="zones" color="#38bdf8" />
          <KPICard icon="🤖" title="AI Confidence" value={avgConfidence} unit="%" color="#2dd4bf" />
          <KPICard icon="⛽" title="Fuel Saved" value={34} unit="%" color="#a3e635" />
          <KPICard icon="🏠" title="Safe Return" value={100} unit="%" color="#fbbf24" />
        </div>

        <div className="main-grid">
          <div className="left-panel">
            <div className="weather-strip" style={{ minHeight:70, display:"flex", alignItems:"center", padding:"0 12px" }}>
              {weatherLoading ? <WeatherSkeleton /> : weatherError ? (
                <div style={{ color:"#f43f5e", fontSize:"0.8rem" }}>Weather data temporarily unavailable</div>
              ) : (
                <div className="wx-grid">
                  <div className="wx-cell">Wind: {weather?.wind_speed} km/h</div>
                  <div className="wx-cell">Wave: {weather?.wave_height} m</div>
                  <div className="wx-cell">Temp: {weather?.temperature}°C</div>
                  <div className="wx-cell">Condition: <span style={{ 
                    color: weather?.status === 'dangerous' ? '#f43f5e' : 
                           weather?.status === 'caution' ? '#fbbf24' : '#2dd4bf' 
                  }}>{weather?.status?.toUpperCase()}</span></div>
                </div>
              )}
            </div>

            <div className="panel-tabs">
              <button className={`panel-tab ${sidePanel === "zones" ? "active" : ""}`} onClick={() => setSidePanel("zones")}>🎯 Zones</button>
              <button className={`panel-tab ${sidePanel === "data" ? "active" : ""}`} onClick={() => setSidePanel("data")}>📡 Sources</button>
              <button className={`panel-tab ${sidePanel === "weather" ? "active" : ""}`} onClick={() => setSidePanel("weather")}>🌤️ Charts</button>
            </div>

            <div className="sidebar-content" style={{ overflowY:"auto", flex:1 }}>
              {sidePanel === "zones" && (
                <div className="zones-list">
                   <div style={{ padding: "8px 12px" }}>
                      <button 
                        onClick={() => { setShowRoutePanel(true); fetchRoute(ZONES.slice(0, 3).map(z => z.id)); }} 
                        disabled={routeLoading || ZONES.length === 0}
                        style={{ width:"100%", padding:"12px", background:"#0ea5e9", color:"white", borderRadius:8, fontWeight:600, opacity: routeLoading ? 0.5 : 1 }}
                      >
                        {routeLoading ? "Calculating..." : "🗺️ Optimize Full Route"}
                      </button>
                    </div>

                    {showRoutePanel && route && (
                      <div className="route-banner" style={{ margin:"0 12px 12px", padding:"12px", background:"rgba(14,165,233,0.1)", border:"1px solid rgba(14,165,233,0.2)", borderRadius:10 }}>
                        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline" }}>
                          <span style={{ fontWeight:"bold", color:"#38bdf8", fontSize:"0.8rem" }}>OPTIMIZED MULTI-ZONE</span>
                          <button onClick={() => setShowRoutePanel(false)} style={{ background:"none", border:"none", color:"#94a3b8", cursor:"pointer" }}>✕</button>
                        </div>
                        <div style={{ fontSize:"0.9rem", marginTop:4 }}>{route?.total_distance_km} km total · {route?.total_fuel_liters}L fuel est.</div>
                      </div>
                    )}

                  {ZONES.length === 0 && !zonesLoading && (
                    <div style={{ padding:40, textAlign:"center", color:"#64748b" }}>No fishing zones found in this area.</div>
                  )}

                  {ZONES.map(zone => {
                    const status = confColor(zone.confidence);
                    return (
                      <div key={zone.id} className={`zone-card ${selectedZone === zone.id ? "active" : ""}`} onClick={() => setSelectedZone(zone.id)}>
                        <div className="zc-header">
                          <span className="zc-name">{zone.name}</span>
                          <span className="zc-badge" style={{ color: status.text, background: status.bg }}>{status.label}</span>
                        </div>
                        <div className="zc-conf-row">
                          <div className="zc-conf-track"><div className="zc-conf-fill" style={{ width: `${zone.confidence}%`, background: status.text }} /></div>
                          <span className="zc-conf-val">{zone.confidence}%</span>
                        </div>
                        <div className="zc-meta">
                          <span>📍 {zone.distance_km}km</span>
                          <span>🐟 {zone.species}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {sidePanel === "data" && (
                <div className="data-panel" style={{ padding:16 }}>
                  <div style={{ color: "#38bdf8", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "1px", marginBottom: 16 }}>SYSTEM STATUS</div>
                  {DATA_SOURCES.map(source => (
                    <div key={source.name} style={{ display:"flex", alignItems:"center", gap:12, marginBottom:16, padding:12, background:"rgba(255,255,255,0.02)", borderRadius:8 }}>
                      <span style={{ fontSize:20 }}>{source.icon}</span>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:"0.85rem", fontWeight:600 }}>{source.name}</div>
                        <div style={{ fontSize:"0.7rem", color:"#94a3b8" }}>Updated {source.updated}</div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontSize:"0.75rem", color: source.status === "online" ? "#a3e635" : "#fbbf24" }}>● {source.status.toUpperCase()}</div>
                        <div style={{ fontSize:"0.7rem", color:"#64748b" }}>{source.quality}% quality</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sidePanel === "weather" && (
                <div className="charts-panel" style={{ padding:16 }}>
                  <div style={{ color: "#38bdf8", fontSize: "0.75rem", fontWeight: 700, letterSpacing: "1px", marginBottom: 16 }}>OCEANOMETRIC CHARTS</div>
                  <SSTChart zone={null} />
                  <div style={{ height:20 }} />
                  <ChlorophyllChart zone={null} />
                </div>
              )}
            </div>
          </div>

          <div className="map-panel">
            <FishingMap 
              zones={ZONES} 
              selectedZone={selectedZone} 
              onZoneSelect={setSelectedZone}
              userPosition={resolvedLocation}
              locationSource={locationSource}
              optimizedRoute={route}
            />
          </div>

          <div className="right-panel">
             <div style={{ padding:16, borderBottom:"1px solid rgba(255,255,255,0.05)" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                   <div style={{ fontWeight:700, fontSize:"0.8rem", letterSpacing:"1px", color:"#38bdf8" }}>INTELLIGENCE FEED</div>
                   <div className="live-indicator"><span className="pulse-dot" /> LIVE</div>
                </div>
             </div>
             <div className="feed-list" ref={feedRef} style={{ padding:16, overflowY:"auto" }}>
              {feedItems.map(item => (
                <div key={item.id} className="feed-item" style={{ borderLeft:`2px solid ${item.color}`, paddingLeft:12, marginBottom:20 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", fontSize:"0.7rem", color:"#64748b", marginBottom:4 }}>
                    <span>{item.icon} {item.type.toUpperCase()}</span>
                    <span>{item.time}</span>
                  </div>
                  <div className="feed-msg" style={{ fontSize:"0.85rem", lineHeight:1.4 }}>{item.msg}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <style>{`
        .dash-root { height: 100vh; background: #0b1220; color: #f1f5f9; display: flex; flex-direction: column; overflow: hidden; font-family: 'Outfit', sans-serif; }
        .dash-nav { height: 64px; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; align-items: center; justify-content: space-between; padding: 0 20px; background: rgba(15, 23, 42, 0.8); backdrop-filter: blur(20px); z-index: 1000; flex-shrink: 0; }
        .nav-left { display: flex; align-items: center; }
        .nav-logo { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1.25rem; }
        .logo-dot { width: 10px; height: 10px; background: #38bdf8; border-radius: 50%; box-shadow: 0 0 15px #38bdf8; }
        .logo-text span { color: #38bdf8; }
        .nav-divider { width: 1px; height: 24px; background: rgba(255,255,255,0.1); margin: 0 20px; }
        .nav-links { display: flex; gap: 20px; }
        .nav-link { color: #94a3b8; text-decoration: none; font-size: 0.85rem; font-weight: 600; transition: color 0.2s; display: flex; align-items: center; gap: 6px; }
        .nav-link.active, .nav-link:hover { color: #38bdf8; }
        .nav-center { display: flex; flex-direction: column; align-items: center; justify-content: center; }
        .nav-time { font-family: 'Space Mono', monospace; font-size: 1.1rem; font-weight: 700; color: #38bdf8; line-height: 1; margin-bottom: 2px; }
        .nav-date { font-size: 0.7rem; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; line-height: 1; }
        .nav-right { display: flex; align-items: center; gap: 16px; }
        .nav-pill { display: flex; align-items: center; gap: 6px; padding: 5px 12px; background: rgba(56, 189, 248, 0.05); border: 1px solid rgba(56, 189, 248, 0.15); border-radius: 20px; font-size: 0.75rem; font-weight: 700; color: #38bdf8; }
        .pill-dot { width: 6px; height: 6px; border-radius: 50%; }
        .pill-dot.green { background: #16a34a; box-shadow: 0 0 8px #16a34a; }
        .nav-user-info { display: flex; align-items: center; gap: 10px; padding: 4px 12px; border-left: 1px solid rgba(255,255,255,0.05); }
        .nav-avatar { width: 32px; height: 32px; background: linear-gradient(135deg, #38bdf8, #818cf8); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 800; color: white; border: 2px solid rgba(255,255,255,0.1); box-shadow: 0 4px 12px rgba(0,0,0,0.2); }
        .nav-user-text { line-height: 1.1; }
        .nav-user-name { font-size: 0.8rem; font-weight: 700; color: #f1f5f9; }
        .nav-user-role { font-size: 0.65rem; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.3px; }
        .nav-logout-btn { background: rgba(244, 63, 94, 0.1); border: 1px solid rgba(244, 63, 94, 0.2); color: #f43f5e; padding: 6px 14px; border-radius: 8px; font-size: 0.75rem; font-weight: 700; cursor: pointer; transition: all 0.2s; }
        .nav-logout-btn:hover { background: rgba(244, 63, 94, 0.2); transform: translateY(-1px); }
        
        .dash-body { flex: 1; display: flex; flex-direction: column; padding: 20px; overflow-y: auto; overflow-x: hidden; }
        .kpi-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 20px; flex-shrink: 0; }
        .main-grid { flex: 1; display: grid; grid-template-columns: 320px 1fr 300px; gap: 20px; min-height: 600px; }
        
        .left-panel, .map-panel, .right-panel { background: rgba(15, 23, 42, 0.4); border: 1px solid rgba(255,255,255,0.05); border-radius: 16px; display: flex; flex-direction: column; overflow: hidden; backdrop-filter: blur(10px); }
        
        /* Custom Scrollbar */
        .sidebar-content::-webkit-scrollbar, .feed-list::-webkit-scrollbar, .dash-body::-webkit-scrollbar { width: 5px; }
        .sidebar-content::-webkit-scrollbar-track, .feed-list::-webkit-scrollbar-track, .dash-body::-webkit-scrollbar-track { background: transparent; }
        .sidebar-content::-webkit-scrollbar-thumb, .feed-list::-webkit-scrollbar-thumb, .dash-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
        .sidebar-content::-webkit-scrollbar-thumb:hover, .feed-list::-webkit-scrollbar-thumb:hover, .dash-body::-webkit-scrollbar-thumb:hover { background: rgba(56, 189, 248, 0.3); }

        /* Laptop & Mobile Responsiveness */
        @media (max-width: 1440px) {
          .main-grid { grid-template-columns: 300px 1fr 280px; gap: 15px; }
          .kpi-row { gap: 15px; }
        }

        @media (max-width: 1200px) {
          .main-grid { grid-template-columns: 280px 1fr; grid-template-rows: auto auto; }
          .right-panel { grid-column: span 2; height: 300px; }
          .nav-divider, .nav-date { display: none; }
        }

        @media (max-width: 1024px) {
          .dash-root { height: auto; overflow: visible; }
          .dash-body { overflow: visible; }
          .main-grid { grid-template-columns: 1fr; }
          .left-panel, .map-panel, .right-panel { grid-column: span 1; height: 500px; }
          .kpi-row { grid-template-columns: repeat(2, 1fr); }
          .nav-center { display: none; }
          .hide-mobile { display: none; }
        }

        @media (max-width: 640px) {
          .dash-body { padding: 12px; }
          .kpi-row { grid-template-columns: 1fr; gap: 12px; }
          .dash-nav { padding: 0 12px; }
          .nav-links { gap: 12px; }
          .nav-link span { display: none; }
          .nav-logo .logo-text { display: none; }
        }

        .weather-strip { border-bottom: 1px solid rgba(255,255,255,0.05); background: rgba(255,255,255,0.02); }
        .wx-grid { width: 100%; display: flex; justify-content: space-between; align-items: center; }
        .wx-cell { font-size: 0.85rem; font-weight: 600; color: #e2e8f0; }
        .panel-tabs { display: flex; padding: 8px; gap: 4px; background: rgba(0,0,0,0.2); border-bottom: 1px solid rgba(255,255,255,0.05); }
        .panel-tab { flex: 1; padding: 8px; border: none; background: none; color: #64748b; font-size: 0.75rem; font-weight: 700; border-radius: 8px; cursor: pointer; transition: all 0.2s; }
        .panel-tab.active { background: #38bdf8; color: white; }
        .zone-card { padding: 12px; border-bottom: 1px solid rgba(255,255,255,0.03); cursor: pointer; transition: all 0.2s; border-left: 3px solid transparent; }
        .zone-card:hover { background: rgba(255,255,255,0.03); }
        .zone-card.active { background: rgba(56, 189, 248, 0.08); border-left-color: #38bdf8; }
        .zc-header { display: flex; justify-content: space-between; margin-bottom: 8px; }
        .zc-name { font-size: 0.85rem; font-weight: 700; color: #f1f5f9; }
        .zc-badge { font-size: 0.65rem; font-weight: 800; padding: 2px 6px; border-radius: 4px; }
        .zc-conf-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
        .zc-conf-track { flex: 1; height: 4px; background: rgba(255,255,255,0.05); border-radius: 2px; overflow: hidden; }
        .zc-conf-fill { height: 100%; border-radius: 2px; }
        .zc-conf-val { font-size: 0.75rem; font-weight: 700; font-family: 'Space Mono', monospace; width: 32px; }
        .zc-meta { display: flex; gap: 12px; font-size: 0.7rem; color: #94a3b8; font-weight: 500; }
        .live-indicator { display: flex; align-items: center; gap: 6px; font-size: 0.7rem; font-weight: 800; color: #2dd4bf; }
        .pulse-dot { width: 6px; height: 6px; background: #2dd4bf; border-radius: 50%; animation: pulse-feed 2s infinite; }
        @keyframes pulse-feed { 0% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.5); opacity: 0.5; } 100% { transform: scale(1); opacity: 1; } }
      `}</style>
    </div>
  );
}
