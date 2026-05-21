import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../store/useStore";

const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap');`;

const DOT_COLOR = { operational: "#a3e635", online: "#a3e635", degraded: "#fbbf24", offline: "#f43f5e" };
const STATUS_COLOR = { active: "#a3e635", inactive: "#f43f5e", monitoring: "#fbbf24",
                       scheduled: "#38bdf8", completed: "#a3e635", online: "#a3e635",
                       operational: "#a3e635" };

function Dot({ status }) {
  const c = DOT_COLOR[status] || "#64748b";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: c,
                     boxShadow: `0 0 7px ${c}`, display: "inline-block" }} />
      <span style={{ color: c, fontSize: 12, fontFamily: "'Space Mono',monospace" }}>{status}</span>
    </span>
  );
}

function Badge({ status }) {
  const c = STATUS_COLOR[status] || "#64748b";
  return (
    <span style={{ background: `${c}18`, border: `1px solid ${c}55`, color: c,
                   borderRadius: 4, padding: "2px 10px", fontSize: 11,
                   fontFamily: "'Space Mono',monospace", fontWeight: 700 }}>
      {status}
    </span>
  );
}

// ── Mock data for prototype ────────────────────────────────────────────────
const MOCK_HEALTH = {
  overall: "healthy",
  total_users: 12400,
  active_zones: 5,
  predictions_today: 247,
  system_load: { cpu_pct: 34, mem_pct: 58, disk_pct: 41 },
  services: {
    api: { status: "operational", latency_ms: 12 },
    database: { status: "operational", latency_ms: 4, connections: 18 },
    redis_cache: { status: "operational", latency_ms: 1 },
    ml_service: { status: "operational", latency_ms: 89 },
    satellite_feed: { status: "online", last_pass: "14 min ago" },
    imd_weather: { status: "online", updated: "3 min ago" },
  },
};

const MOCK_USERS = [
  { id: 1, name: "Mariyan Selvam", phone: "+91 94433-12345", village: "Pudukkottai", district: "Thoothukudi", total_trips: 48, total_catch_kg: 3840, ai_zone_usage_pct: 92, last_trip: "2026-03-12", status: "active" },
  { id: 2, name: "Rajan Pillai", phone: "+91 98765-23456", village: "Mandapam", district: "Ramanathapuram", total_trips: 36, total_catch_kg: 2910, ai_zone_usage_pct: 78, last_trip: "2026-03-11", status: "active" },
  { id: 3, name: "Selvam Karthik", phone: "+91 94004-34567", village: "Pamban", district: "Ramanathapuram", total_trips: 22, total_catch_kg: 1520, ai_zone_usage_pct: 61, last_trip: "2026-03-10", status: "active" },
  { id: 4, name: "Anbu Arasan", phone: "+91 97891-45678", village: "Manapad", district: "Kanniyakumari", total_trips: 14, total_catch_kg: 980, ai_zone_usage_pct: 45, last_trip: "2026-02-28", status: "monitoring" },
  { id: 5, name: "Ganesan Vel", phone: "+91 93445-56789", village: "Colachel", district: "Tirunelveli", total_trips: 8, total_catch_kg: 440, ai_zone_usage_pct: 38, last_trip: "2026-02-20", status: "inactive" },
];

const MOCK_SCHEDULE = [
  { satellite: "INSAT-3D", agency: "ISRO", pass_time: "2026-03-13T08:20:00", coverage: "Gulf of Mannar", data_type: "SST / Cloud", quality_pct: 98, status: "completed" },
  { satellite: "Sentinel-1 SAR", agency: "ESA", pass_time: "2026-03-13T09:45:00", coverage: "Tamil Nadu Coast", data_type: "SAR Surface", quality_pct: 94, status: "completed" },
  { satellite: "INSAT-3DR", agency: "ISRO", pass_time: "2026-03-13T13:10:00", coverage: "Full Coast", data_type: "Wind / Precip", quality_pct: null, status: "scheduled" },
  { satellite: "MODIS Terra", agency: "NASA", pass_time: "2026-03-13T14:30:00", coverage: "Palk Bay", data_type: "Chlorophyll-a", quality_pct: null, status: "scheduled" },
  { satellite: "Oceansat-3", agency: "ISRO", pass_time: "2026-03-13T16:55:00", coverage: "Adam's Bridge", data_type: "Ocean Colour", quality_pct: null, status: "scheduled" },
];

const MOCK_ML = {
  overall_accuracy_pct: 91.4,
  precision_at_3: 0.87,
  training_samples: 48200,
  algorithm: "Random Forest + LSTM",
  deployment: { version: "v2.4.1" },
  per_species_accuracy: {
    "Indian Oil Sardine": 0.94,
    "Indian Mackerel": 0.89,
    "Yellowfin Tuna": 0.85,
    "Banana Prawn": 0.91,
    "Indian Anchovy": 0.87,
  },
};

export default function Admin() {
  const navigate = useNavigate();
  const { user, logout } = useStore();
  const [health] = useState(MOCK_HEALTH);
  const [users] = useState(MOCK_USERS);
  const [schedule] = useState(MOCK_SCHEDULE);
  const [ml] = useState(MOCK_ML);
  const [loading] = useState(false);
  const [tab, setTab] = useState("users");
  const [uploadStatus, setUploadStatus] = useState(null);
  const [drag, setDrag] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  async function handleUpload(file) {
    if (!file) return;
    setUploadStatus({ loading: true, msg: "Uploading…" });
    await new Promise(r => setTimeout(r, 1200));
    setUploadStatus({ ok: true, msg: `✓ ${file.name} — ${Math.floor(Math.random()*500)+100} records queued for processing` });
  }

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "#05080f", display: "flex",
                  alignItems: "center", justifyContent: "center",
                  fontFamily: "'Space Mono',monospace", color: "#38bdf8" }}>
      <style>{FONTS}</style>
      LOADING ADMIN PANEL…
    </div>
  );

  const services = health?.services || {};

  return (
    <div style={{ minHeight: "100vh", background: "#05080f", fontFamily: "'Outfit',sans-serif", color: "#e2e8f0" }}>
      <style>{FONTS}{`
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}
        tr:hover td{background:rgba(56,189,248,.03)!important}
        .upzone:hover{border-color:rgba(56,189,248,.5)!important;background:rgba(56,189,248,.07)!important}
      `}</style>

      <nav style={{ background: "#0b1220", borderBottom: "1px solid rgba(56,189,248,.15)",
                    padding: "0 32px", height: 64, display: "flex", alignItems: "center",
                    justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
        <span style={{ fontFamily: "'Space Mono',monospace", fontSize: 18, fontWeight: 700,
                       color: "#38bdf8", letterSpacing: 2 }}>AQUANET AI</span>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ background: "rgba(244,63,94,.15)", border: "1px solid rgba(244,63,94,.4)",
                         color: "#f43f5e", borderRadius: 4, padding: "2px 10px", fontSize: 11,
                         fontFamily: "'Space Mono',monospace", fontWeight: 700 }}>ADMIN</span>
          <span style={{ fontSize: 13, color: "#64748b" }}>{user?.name || "Administrator"}</span>
          <button onClick={handleLogout} style={{
            padding: "5px 14px", borderRadius: 8,
            border: "1px solid rgba(244,63,94,0.35)",
            background: "rgba(244,63,94,0.09)",
            color: "#f43f5e", fontFamily: "'Outfit',sans-serif",
            fontSize: 11, fontWeight: 600, cursor: "pointer"
          }}>
            ⏻ Logout
          </button>
        </div>
      </nav>

      <div style={{ padding: 32, maxWidth: 1400, margin: "0 auto" }}>
        <div style={{ fontSize: 24, fontWeight: 700, color: "#f1f5f9", marginBottom: 4 }}>
          System Administration
        </div>
        <div style={{ fontSize: 14, color: "#64748b", marginBottom: 32 }}>
          AquaNet AI Platform Management · Gulf of Mannar Operations
        </div>

        {/* Stats row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 28 }}>
          {[
            { label: "Total Users",          val: health?.total_users ?? "—",  sub: `${users.filter(u=>u.status==="active").length} active` },
            { label: "Active Zones",          val: health?.active_zones ?? 5,   sub: "Prediction zones live" },
            { label: "AI Predictions Today",  val: health?.predictions_today ?? "—", sub: "Zone confidence calls" },
            { label: "System Status", val: health?.overall === "healthy" ? "●" : "⚠",
              sub: health?.overall ?? "unknown", color: health?.overall === "healthy" ? "#a3e635" : "#fbbf24" },
          ].map((s, i) => (
            <div key={i} style={{ background: "#0b1220", border: "1px solid rgba(56,189,248,.12)",
                                   borderRadius: 12, padding: "20px 24px" }}>
              <div style={{ fontSize: 11, color: "#64748b", fontFamily: "'Space Mono',monospace",
                             textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>{s.label}</div>
              <div style={{ fontSize: 28, fontWeight: 800, fontFamily: "'Space Mono',monospace",
                             color: s.color || "#38bdf8", lineHeight: 1 }}>{s.val}</div>
              <div style={{ fontSize: 12, color: "#475569", marginTop: 4 }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Health + ML */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 28 }}>
          {/* Health */}
          <div style={{ background: "#0b1220", border: "1px solid rgba(56,189,248,.12)",
                         borderRadius: 14, padding: 24 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase",
                           letterSpacing: 1.5, marginBottom: 16, fontFamily: "'Space Mono',monospace" }}>
              System Health
            </div>
            {Object.entries(services).map(([name, data]) => {
              const st = data.status || "unknown";
              const c = DOT_COLOR[st] || "#64748b";
              return (
                <div key={name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
                                          padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,.04)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: c,
                                   boxShadow: `0 0 7px ${c}`, display: "inline-block", flexShrink: 0 }} />
                    <span style={{ fontWeight: 600, color: "#e2e8f0", fontSize: 14 }}>
                      {name.replace(/_/g," ").toUpperCase()}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                    {data.latency_ms   && <span style={{ fontFamily:"'Space Mono',monospace",fontSize:12,color:"#64748b"}}>{data.latency_ms}ms</span>}
                    {data.connections !== undefined && <span style={{fontFamily:"'Space Mono',monospace",fontSize:12,color:"#64748b"}}>{data.connections} conn</span>}
                    {data.last_pass    && <span style={{fontFamily:"'Space Mono',monospace",fontSize:12,color:"#64748b"}}>{data.last_pass}</span>}
                    {data.updated      && <span style={{fontFamily:"'Space Mono',monospace",fontSize:12,color:"#64748b"}}>{data.updated}</span>}
                    <Dot status={st} />
                  </div>
                </div>
              );
            })}
            {health?.system_load && (
              <div style={{ marginTop: 16, display: "flex", gap: 24 }}>
                {Object.entries(health.system_load).map(([k, v]) => (
                  <div key={k} style={{ textAlign: "center" }}>
                    <div style={{ fontFamily:"'Space Mono',monospace",fontSize:18,fontWeight:700,
                                   color: v > 70 ? "#fbbf24" : "#a3e635" }}>{v}%</div>
                    <div style={{ fontSize:11,color:"#475569",textTransform:"uppercase" }}>
                      {k.replace("_pct","").replace(/_/g," ")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ML + Upload */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* ML accuracy */}
            <div style={{ background: "#0b1220", border: "1px solid rgba(56,189,248,.12)",
                           borderRadius: 14, padding: 24, flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase",
                             letterSpacing: 1.5, marginBottom: 16, fontFamily: "'Space Mono',monospace" }}>
                ML Model Accuracy
              </div>
              {ml && (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {[
                    ["Overall Accuracy", `${ml.overall_accuracy_pct}%`, "#a3e635"],
                    ["Precision@3",      `${ml.precision_at_3}`,        "#38bdf8"],
                    ["Training Samples", ml.training_samples?.toLocaleString(), "#e2e8f0"],
                    ["Algorithm",        ml.algorithm,                   "#e2e8f0"],
                    ["Model Version",    ml.deployment?.version,         "#2dd4bf"],
                  ].map(([lbl, val, col]) => (
                    <div key={lbl} style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#94a3b8", fontSize: 13 }}>{lbl}</span>
                      <span style={{ fontFamily:"'Space Mono',monospace", color: col, fontSize: 12, fontWeight: 700 }}>{val}</span>
                    </div>
                  ))}
                  <div style={{ marginTop: 8 }}>
                    {Object.entries(ml.per_species_accuracy || {}).map(([sp, acc]) => (
                      <div key={sp} style={{ marginBottom: 6 }}>
                        <div style={{ display:"flex",justifyContent:"space-between",marginBottom:2 }}>
                          <span style={{ fontSize:11,color:"#64748b" }}>{sp}</span>
                          <span style={{ fontFamily:"'Space Mono',monospace",fontSize:11,color:"#94a3b8" }}>{Math.round(acc*100)}%</span>
                        </div>
                        <div style={{ height:3,background:"rgba(255,255,255,.06)",borderRadius:2 }}>
                          <div style={{ height:"100%",width:`${acc*100}%`,background:"#38bdf8",borderRadius:2 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Upload */}
            <div style={{ background: "#0b1220", border: "1px solid rgba(56,189,248,.12)",
                           borderRadius: 14, padding: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase",
                             letterSpacing: 1.5, marginBottom: 14, fontFamily: "'Space Mono',monospace" }}>
                Ingest Satellite Data
              </div>
              <div className="upzone"
                style={{ border: `2px dashed ${drag ? "rgba(56,189,248,.6)" : "rgba(56,189,248,.2)"}`,
                          borderRadius: 10, padding: 24, textAlign: "center", cursor: "pointer",
                          transition: "all .2s", background: drag ? "rgba(56,189,248,.06)" : "transparent" }}
                onDragOver={e => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={e => { e.preventDefault(); setDrag(false); handleUpload(e.dataTransfer.files[0]); }}
                onClick={() => document.getElementById("sat-file").click()}
              >
                <div style={{ fontSize: 28, marginBottom: 8 }}>🛰️</div>
                <div style={{ fontSize: 13, color: "#94a3b8" }}>Drop CSV / JSON satellite data here</div>
                <div style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>or click to browse</div>
                <input id="sat-file" type="file" accept=".csv,.json,.nc,.h5"
                  style={{ display: "none" }} onChange={e => handleUpload(e.target.files[0])} />
              </div>
              {uploadStatus && (
                <div style={{
                  marginTop: 12, padding: "10px 14px", borderRadius: 8,
                  background: uploadStatus.ok ? "rgba(163,230,53,.08)" : uploadStatus.loading ? "rgba(56,189,248,.08)" : "rgba(244,63,94,.08)",
                  border: `1px solid ${uploadStatus.ok ? "rgba(163,230,53,.3)" : uploadStatus.loading ? "rgba(56,189,248,.3)" : "rgba(244,63,94,.3)"}`,
                  fontSize: 12, fontFamily: "'Space Mono',monospace",
                  color: uploadStatus.ok ? "#a3e635" : uploadStatus.loading ? "#38bdf8" : "#f43f5e",
                }}>{uploadStatus.msg}</div>
              )}
            </div>
          </div>
        </div>

        {/* Users / Schedule table */}
        <div style={{ background: "#0b1220", border: "1px solid rgba(56,189,248,.12)",
                       borderRadius: 14, padding: 24, boxShadow: "0 8px 32px rgba(0,0,0,.4)" }}>
          <div style={{ display: "flex", gap: 0, marginBottom: 20,
                         borderBottom: "1px solid rgba(56,189,248,.1)" }}>
            {["users", "schedule"].map(t => (
              <button key={t} onClick={() => setTab(t)} style={{
                background: "none", border: "none", cursor: "pointer", padding: "10px 24px",
                fontSize: 13, fontWeight: 600,
                color: tab === t ? "#38bdf8" : "#475569",
                borderBottom: tab === t ? "2px solid #38bdf8" : "2px solid transparent",
                fontFamily: "'Outfit',sans-serif", transition: "color .2s",
                textTransform: "uppercase", letterSpacing: 1,
              }}>
                {t === "users" ? "👤 Users" : "🛰️ Satellite Schedule"}
              </button>
            ))}
          </div>

          {tab === "users" && (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr>{["Name","Phone","Village / District","Trips","Catch (kg)","AI Usage","Last Trip","Status"].map(h => (
                  <th key={h} style={{ textAlign:"left",padding:"10px 12px",fontFamily:"'Space Mono',monospace",
                                       fontSize:11,color:"#475569",borderBottom:"1px solid rgba(56,189,248,.08)",
                                       fontWeight:700,letterSpacing:.5,textTransform:"uppercase" }}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",color:"#f1f5f9",fontWeight:600 }}>{u.name}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",fontFamily:"'Space Mono',monospace",fontSize:12,color:"#cbd5e1" }}>{u.phone}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",color:"#94a3b8",fontSize:12 }}>{u.village} / {u.district}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",fontFamily:"'Space Mono',monospace",textAlign:"center",color:"#cbd5e1" }}>{u.total_trips}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",fontFamily:"'Space Mono',monospace",color:"#2dd4bf" }}>{u.total_catch_kg?.toLocaleString()}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)" }}>
                      <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                        <div style={{ flex:1,height:4,background:"rgba(255,255,255,.06)",borderRadius:2 }}>
                          <div style={{ height:"100%",width:`${u.ai_zone_usage_pct}%`,background:"#38bdf8",borderRadius:2 }} />
                        </div>
                        <span style={{ fontFamily:"'Space Mono',monospace",fontSize:11,color:"#38bdf8",minWidth:32 }}>{u.ai_zone_usage_pct}%</span>
                      </div>
                    </td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",fontFamily:"'Space Mono',monospace",fontSize:11,color:"#64748b" }}>
                      {u.last_trip ? new Date(u.last_trip).toLocaleDateString() : "—"}
                    </td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)" }}><Badge status={u.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "schedule" && (
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr>{["Satellite","Agency","Pass Time","Coverage","Data Type","Quality","Status"].map(h => (
                  <th key={h} style={{ textAlign:"left",padding:"10px 12px",fontFamily:"'Space Mono',monospace",
                                       fontSize:11,color:"#475569",borderBottom:"1px solid rgba(56,189,248,.08)",
                                       fontWeight:700,letterSpacing:.5,textTransform:"uppercase" }}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {schedule.map((s, i) => (
                  <tr key={i}>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",color:"#f1f5f9",fontWeight:600 }}>{s.satellite}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",color:"#64748b",fontSize:12 }}>{s.agency}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",fontFamily:"'Space Mono',monospace",fontSize:11,color:"#cbd5e1" }}>
                      {new Date(s.pass_time).toLocaleString()}
                    </td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",fontSize:12,color:"#94a3b8" }}>{s.coverage}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",fontFamily:"'Space Mono',monospace",fontSize:11,color:"#2dd4bf" }}>{s.data_type}</td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)",fontFamily:"'Space Mono',monospace",color: s.quality_pct ? "#a3e635" : "#475569" }}>
                      {s.quality_pct ? `${s.quality_pct}%` : "—"}
                    </td>
                    <td style={{ padding:"12px",borderBottom:"1px solid rgba(255,255,255,.04)" }}><Badge status={s.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
