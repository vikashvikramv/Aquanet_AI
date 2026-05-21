import { useState } from "react";

const ALERTS = [
  { id: 1, severity: "info", icon: "🛰️", title: "INSAT-3D SST Pass Completed", body: "Gulf of Mannar sector updated. SST average 27.4°C. Optimal conditions persisting.", source: "Satellite", time: "06:42 IST", zone: null, active: true },
  { id: 2, severity: "warning", icon: "⚠️", title: "Caution: Z003 Wave Height Elevated", body: "Wave height reaching 2.0m at Mannar Ridge zone. Experienced vessels only. Monitor IMD updates before departure.", source: "IMD Weather", time: "06:15 IST", zone: "Z003", active: true },
  { id: 3, severity: "info", icon: "🤖", title: "AI Model Update: Z001 Confidence Raised", body: "Indian Oil Sardine shoal detection confidence increased to 94% following latest chlorophyll bloom satellite pass.", source: "AquaNet AI", time: "05:58 IST", zone: "Z001", active: true },
  { id: 4, severity: "info", icon: "🌿", title: "Chlorophyll Bloom Detected — Tuticorin Shelf", body: "MODIS Aqua detected significant Chl-a concentration spike (+0.8 mg/m³ in 24 hrs) at Z004. Elevated baitfish activity expected.", source: "CMEMS", time: "05:30 IST", zone: "Z004", active: true },
  { id: 5, severity: "critical", icon: "🌀", title: "Cyclone Watch: Bay of Bengal (Remote)", body: "Low pressure system forming at 14°N, 85°E. Currently 600 km NE — no immediate threat. Continue monitoring. Next advisory 12:00 IST.", source: "IMD Cyclone Division", time: "04:00 IST", zone: null, active: true },
  { id: 6, severity: "info", icon: "✅", title: "All-Clear: Coast Guard Clearance Issued", body: "Tamil Nadu Fisheries Dept confirms all zones Z001–Z005 cleared for fishing operations today. Green flag issued.", source: "TN Fisheries Dept", time: "04:30 IST", zone: null, active: true },
  { id: 7, severity: "warning", icon: "🌧️", title: "Rain Advisory: Palk Bay Sector", body: "Scattered showers expected 14:00–17:00 IST in Z002 vicinity. Plan return before 13:30 IST.", source: "IMD Weather", time: "Yesterday 18:00", zone: "Z002", active: false },
];

const sevConfig = {
  critical: { bg: "rgba(244,63,94,0.08)", border: "rgba(244,63,94,0.3)", label: "#f43f5e", badge: "#f43f5e" },
  warning: { bg: "rgba(251,191,36,0.08)", border: "rgba(251,191,36,0.25)", label: "#fbbf24", badge: "#fbbf24" },
  info: { bg: "rgba(56,189,248,0.05)", border: "rgba(56,189,248,0.15)", label: "#38bdf8", badge: "#38bdf8" },
};

export default function Alerts() {
  const [filter, setFilter] = useState("all");
  const [dismissed, setDismissed] = useState([]);

  const visible = ALERTS.filter((a) => {
    if (dismissed.includes(a.id)) return false;
    if (filter === "active") return a.active;
    if (filter !== "all") return a.severity === filter;
    return true;
  });

  const counts = {
    critical: ALERTS.filter((a) => a.severity === "critical" && !dismissed.includes(a.id)).length,
    warning: ALERTS.filter((a) => a.severity === "warning" && !dismissed.includes(a.id)).length,
    info: ALERTS.filter((a) => a.severity === "info" && !dismissed.includes(a.id)).length,
  };

  return (
    <div className="alerts-root">
      <div className="alerts-header">
        <div>
          <h1 className="alerts-title">🔔 Alerts & Advisories</h1>
          <p className="alerts-sub">Real-time maritime safety and fishing intelligence alerts</p>
        </div>
        <div className="alert-counters">
          <div className="ac-chip critical">🔴 {counts.critical} Critical</div>
          <div className="ac-chip warning">🟡 {counts.warning} Warning</div>
          <div className="ac-chip info">🔵 {counts.info} Info</div>
        </div>
      </div>

      <div className="filter-bar">
        {["all", "active", "critical", "warning", "info"].map((f) => (
          <button key={f} className={`filter-btn ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="alerts-list">
        {visible.length === 0 && (
          <div className="no-alerts">
            <span>✅</span>
            <span>No alerts matching this filter</span>
          </div>
        )}
        {visible.map((alert) => {
          const sc = sevConfig[alert.severity];
          return (
            <div key={alert.id} className="alert-card" style={{ background: sc.bg, borderColor: sc.border }}>
              <div className="alert-left">
                <span className="al-icon">{alert.icon}</span>
                <div className="al-content">
                  <div className="al-top">
                    <span className="al-severity" style={{ background: sc.badge + "20", color: sc.badge }}>
                      {alert.severity.toUpperCase()}
                    </span>
                    {alert.zone && <span className="al-zone">Zone {alert.zone}</span>}
                    <span className="al-source">{alert.source}</span>
                  </div>
                  <div className="al-title">{alert.title}</div>
                  <div className="al-body">{alert.body}</div>
                </div>
              </div>
              <div className="alert-right">
                <div className="al-time">{alert.time}</div>
                <div className={`al-status ${alert.active ? "active" : "past"}`}>
                  <span className="al-dot" />
                  {alert.active ? "Active" : "Resolved"}
                </div>
                <button className="dismiss-btn" onClick={() => setDismissed([...dismissed, alert.id])}>
                  ✕
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        
        .alerts-root {
          min-height: 100vh;
          background: #05080f;
          font-family: 'Outfit', sans-serif;
          color: #e2e8f0;
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        
        .alerts-header { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px; }
        .alerts-title { font-size: 26px; font-weight: 800; color: #f1f5f9; }
        .alerts-sub { font-size: 14px; color: #475569; margin-top: 4px; }
        
        .alert-counters { display: flex; gap: 10px; flex-wrap: wrap; }
        
        .ac-chip {
          padding: 6px 14px;
          border-radius: 20px;
          font-size: 13px;
          font-weight: 700;
          border: 1px solid;
        }
        
        .ac-chip.critical { background: rgba(244,63,94,0.1); border-color: rgba(244,63,94,0.3); color: #f43f5e; }
        .ac-chip.warning { background: rgba(251,191,36,0.1); border-color: rgba(251,191,36,0.3); color: #fbbf24; }
        .ac-chip.info { background: rgba(56,189,248,0.08); border-color: rgba(56,189,248,0.2); color: #38bdf8; }
        
        .filter-bar { display: flex; gap: 6px; flex-wrap: wrap; }
        
        .filter-btn {
          padding: 7px 16px;
          border-radius: 20px;
          border: 1px solid rgba(255,255,255,0.06);
          background: rgba(255,255,255,0.03);
          color: #64748b;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }
        
        .filter-btn.active, .filter-btn:hover {
          background: rgba(56,189,248,0.1);
          border-color: rgba(56,189,248,0.3);
          color: #38bdf8;
        }
        
        .alerts-list { display: flex; flex-direction: column; gap: 10px; }
        
        .no-alerts {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 40px;
          font-size: 16px;
          color: #475569;
          font-style: italic;
        }
        
        .alert-card {
          border: 1px solid;
          border-radius: 14px;
          padding: 18px 20px;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          transition: transform 0.2s;
        }
        
        .alert-card:hover { transform: translateX(2px); }
        
        .alert-left { display: flex; gap: 14px; flex: 1; }
        
        .al-icon { font-size: 26px; flex-shrink: 0; margin-top: 2px; }
        
        .al-content { display: flex; flex-direction: column; gap: 6px; }
        
        .al-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        
        .al-severity {
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 700;
          font-family: 'Space Mono', monospace;
        }
        
        .al-zone {
          padding: 2px 8px;
          background: rgba(56,189,248,0.1);
          border: 1px solid rgba(56,189,248,0.2);
          border-radius: 4px;
          font-size: 10px;
          color: #38bdf8;
          font-family: 'Space Mono', monospace;
          font-weight: 700;
        }
        
        .al-source { font-size: 11px; color: #334155; }
        
        .al-title { font-size: 15px; font-weight: 700; color: #f1f5f9; line-height: 1.3; }
        
        .al-body { font-size: 13px; color: #64748b; line-height: 1.5; }
        
        .alert-right {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 8px;
          flex-shrink: 0;
        }
        
        .al-time { font-size: 11px; color: #334155; font-family: 'Space Mono', monospace; }
        
        .al-status {
          display: flex;
          align-items: center;
          gap: 5px;
          font-size: 11px;
          font-weight: 700;
        }
        
        .al-status.active { color: #a3e635; }
        .al-status.past { color: #475569; }
        
        .al-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
          animation: alertPulse 1.5s infinite;
        }
        
        @keyframes alertPulse {
          0%,100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        
        .dismiss-btn {
          padding: 4px 8px;
          background: transparent;
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 6px;
          color: #334155;
          font-size: 12px;
          cursor: pointer;
          transition: all 0.2s;
        }
        
        .dismiss-btn:hover { background: rgba(244,63,94,0.1); color: #f43f5e; border-color: rgba(244,63,94,0.2); }
        
        @media (max-width: 700px) {
          .alert-card { flex-direction: column; }
          .alert-right { flex-direction: row; justify-content: space-between; width: 100%; }
        }
      `}</style>
    </div>
  );
}
