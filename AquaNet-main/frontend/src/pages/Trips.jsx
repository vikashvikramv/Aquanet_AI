import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  Ship as ShipIcon, TrendingUp, Fuel, DollarSign, Calendar, MapPin, 
  Activity, CheckCircle, AlertCircle, Info, Plus, ChevronRight,
  BarChart3, PieChart, FlaskConical
} from "lucide-react";
import { useStore } from "../store/useStore";

const Trips = () => {
  const navigate = useNavigate();
  const { 
    user, logout,
    trips, tripsAnalytics, tripsLoading, tripsError, 
    fetchTrips, fetchTripsAnalytics, createTrip,
    route
  } = useStore();

  const [formData, setFormData] = useState({
    zone_id: "",
    departure_time: "",
    return_time: "",
    catch_kg: 0,
    fuel_used_liters: 0,
    revenue_rs: 0,
    ai_used: true,
    notes: ""
  });

  const [formMsg, setFormMsg] = useState({ type: "", text: "" });
  const [currentTime] = useState(new Date());

  useEffect(() => {
    fetchTrips();
    fetchTripsAnalytics();
  }, [fetchTrips, fetchTripsAnalytics]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormMsg({ type: "info", text: "Logging trip..." });
    const success = await createTrip(formData);
    if (success) {
      setFormMsg({ type: "success", text: "Trip logged and metrics updated!" });
      setTimeout(() => {
        setFormMsg({ type: "", text: "" });
        setFormData({ zone_id: "", departure_time: "", return_time: "", catch_kg: 0, fuel_used_liters: 0, revenue_rs: 0, ai_used: true, notes: "" });
      }, 2000);
    } else {
      setFormMsg({ type: "error", text: tripsError || "Failed to log trip" });
    }
  };

  const stats = tripsAnalytics || {};
  const ai = stats.ai_stats || {};
  const trad = stats.traditional_stats || {};
  const avatarInitials = user?.name ? user.name.split(" ").map(n => n[0]).slice(0, 2).join("") : "U";

  return (
    <div className="trips-container">
      {/* SHARED NAVBAR */}
      <nav className="dash-nav">
        <div className="nav-left">
          <div className="nav-logo">
            <span className="logo-dot" />
            <span className="logo-text">AquaNet<span>AI</span></span>
          </div>
          <div className="nav-divider" />
          <div className="nav-links">
            <Link to="/dashboard" className="nav-link">🗺️ Map</Link>
            <Link to="/trips" className="nav-link active">🚢 Trips</Link>
          </div>
        </div>
        <div className="nav-right">
          <div className="nav-user-info">
            <div className="nav-avatar">{avatarInitials}</div>
            <div className="nav-user-text">
              <div className="nav-user-name">{user?.name || "Demo User"}</div>
              <div className="nav-user-role">{user?.role === "admin" ? "Officer" : "Fisherman"}</div>
            </div>
          </div>
          <button className="nav-logout-btn" onClick={() => { logout(); navigate("/"); }}>⏻ Logout</button>
        </div>
      </nav>

      {/* DASHBOARD BODY */}
      <div className="trips-body">
        {/* Header & Trust Label */}
        <div className="page-header-row">
          <div className="header-text">
            <h1 className="page-title">
              <ShipIcon className="icon-main" />
              My Fishing Trips
            </h1>
            <p className="page-sub">Track efficiency, catch performance, and economic gains.</p>
          </div>
          {stats.is_demo && (
            <div className="demo-badge">
              <FlaskConical size={14} />
              <span>Demo data based on simulated pilot scenarios</span>
            </div>
          )}
        </div>

        {/* KPI Section */}
        <div className="stats-grid">
          <div className="stat-card cyan">
             <DollarSign className="card-icon" />
             <div className="stat-label">Total Revenue</div>
             <div className="stat-val">₹{(stats.total_revenue || 0).toLocaleString()}</div>
             <div className="stat-tag">Cumulative Earned</div>
          </div>
          <div className="stat-card emerald">
             <Activity className="card-icon" />
             <div className="stat-label">Avg AI Efficiency</div>
             <div className="stat-val">{ai.avg_catch_per_hour || 0} kg/hr</div>
             <div className="stat-tag">Catch per Hour</div>
          </div>
          <div className="stat-card indigo">
             <TrendingUp className="card-icon" />
             <div className="stat-label">Catch Improvement</div>
             <div className="stat-val">{stats.catch_improvement_pct ? `+${stats.catch_improvement_pct}%` : "--"}</div>
             <div className="stat-tag">vs Traditional</div>
          </div>
          <div className="stat-card rose">
             <Fuel className="card-icon" />
             <div className="stat-label">Fuel Sensitivity</div>
             <div className="stat-val">{ai.fuel_per_kg || 0} L/kg</div>
             <div className="stat-tag">Fuel used per kg catch</div>
          </div>
        </div>

        <div className="trips-main-grid">
          {/* Analytics Visualization Panel */}
          <div className="analytics-panel glass-card">
            <div className="p-header">
              <BarChart3 size={18} className="text-cyan" />
              <h2>Economic Proof & Efficiency Improvement</h2>
            </div>
            
            <div className="charts-container">
              <div className="chart-group">
                <div className="chart-label">Catch per Hour (kg/hr)</div>
                <div className="bar-stage">
                  <div className="bar-col">
                    <div className="bar trad" style={{ height: `${trad.avg_catch_per_hour ? (trad.avg_catch_per_hour / Math.max(ai.avg_catch_per_hour || 1, trad.avg_catch_per_hour)) * 100 : 5}%` }}></div>
                    <span className="bar-name">Trad</span>
                  </div>
                  <div className="bar-col">
                    <div className="bar ai" style={{ height: `${ai.avg_catch_per_hour ? (ai.avg_catch_per_hour / Math.max(ai.avg_catch_per_hour, trad.avg_catch_per_hour || 1)) * 100 : 5}%` }}></div>
                    <span className="bar-name ai-text">AI</span>
                  </div>
                </div>
                <div className="chart-footer">
                  <span className="improvement-text">{stats.catch_improvement_pct ? `+${stats.catch_improvement_pct}%` : "--"} Gain</span>
                </div>
              </div>

              <div className="chart-group">
                <div className="chart-label">Fuel usage per kg Catch (L/kg)</div>
                <div className="bar-stage">
                  <div className="bar-col">
                    <div className="bar trad" style={{ height: `${trad.fuel_per_kg ? (trad.fuel_per_kg / Math.max(ai.fuel_per_kg || 1, trad.fuel_per_kg)) * 100 : 5}%` }}></div>
                    <span className="bar-name">Trad</span>
                  </div>
                  <div className="bar-col">
                    <div className="bar rose" style={{ height: `${ai.fuel_per_kg ? (ai.fuel_per_kg / Math.max(ai.fuel_per_kg, trad.fuel_per_kg || 1)) * 100 : 5}%` }}></div>
                    <span className="bar-name text-rose">AI</span>
                  </div>
                </div>
                <div className="chart-footer text-rose">
                  {stats.fuel_savings_pct ? `-${stats.fuel_savings_pct}%` : "--"} Fuel Savings
                </div>
              </div>
            </div>
            <div className="p-footer">
              <Info size={14} className="text-cyan" />
              <span>{stats.summary || "Start logging trips to see your AI vs Traditional performance comparison."}</span>
            </div>
          </div>

          {/* Form Panel */}
          <div className="form-panel glass-card">
            <div className="p-header">
              <Plus size={18} className="text-cyan" />
              <h2>Log New Trip</h2>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-field">
                <label>Primary Zone / Location</label>
                <input type="text" placeholder="e.g. Z001" value={formData.zone_id} onChange={e => setFormData({...formData, zone_id: e.target.value})} required />
              </div>
              <div className="form-row">
                <div className="form-field">
                  <label>Departure</label>
                  <input type="datetime-local" value={formData.departure_time} onChange={e => setFormData({...formData, departure_time: e.target.value})} required />
                </div>
                <div className="form-field">
                  <label>Return</label>
                  <input type="datetime-local" value={formData.return_time} onChange={e => setFormData({...formData, return_time: e.target.value})} required />
                </div>
              </div>
              <div className="form-row">
                <div className="form-field">
                  <label>Catch (kg)</label>
                  <input type="number" value={formData.catch_kg} onChange={e => setFormData({...formData, catch_kg: Number(e.target.value)})} required />
                </div>
                <div className="form-field">
                  <label>Fuel (L)</label>
                  <input type="number" value={formData.fuel_used_liters} onChange={e => setFormData({...formData, fuel_used_liters: Number(e.target.value)})} required />
                </div>
              </div>
              <div className="form-field">
                <label>Total Revenue (₹)</label>
                <input type="number" value={formData.revenue_rs} onChange={e => setFormData({...formData, revenue_rs: Number(e.target.value)})} required />
              </div>
              <div className="form-check">
                <input type="checkbox" id="ai" checked={formData.ai_used} onChange={e => setFormData({...formData, ai_used: e.target.checked})} />
                <label htmlFor="ai">AI Recommendation followed</label>
              </div>
              <button type="submit" className="submit-btn" disabled={tripsLoading}>
                {tripsLoading ? "Processing..." : "Log Fishing Trip"}
              </button>
              {formMsg.text && <div className={`form-msg ${formMsg.type}`}>{formMsg.text}</div>}
            </form>
          </div>
        </div>

        {/* History Table */}
        <div className="history-panel glass-card">
          <div className="p-header">
            <Calendar size={18} className="text-cyan" />
            <h2>Trip History</h2>
          </div>
          <div className="table-wrapper">
             <table>
               <thead>
                 <tr>
                    <th>Date</th>
                    <th>Zone</th>
                    <th>Effort</th>
                    <th>Catch</th>
                    <th>Efficiency</th>
                    <th>Revenue</th>
                    <th>Method</th>
                 </tr>
               </thead>
               <tbody>
                  {trips.length === 0 ? (
                    <tr><td colSpan="7" className="empty-cell">No trips logged yet.</td></tr>
                  ) : trips.map(t => (
                    <tr key={t.id}>
                      <td>{new Date(t.departure_time).toLocaleDateString()}</td>
                      <td><MapPin size={10} className="text-cyan" /> {t.zone_id || "MULTI"}</td>
                      <td>{t.duration_hours}h</td>
                      <td className="text-emerald">{t.catch_kg} kg</td>
                      <td><span className="text-cyan">{(t.catch_kg / t.duration_hours).toFixed(1)}</span> <small>kg/hr</small></td>
                      <td>₹{t.revenue_rs.toLocaleString()}</td>
                      <td>
                        <span className={`method-pill ${t.ai_used ? "ai" : "trad"}`}>
                          {t.ai_used ? "🤖 AI Assisted" : "Traditional"}
                        </span>
                      </td>
                    </tr>
                  ))}
               </tbody>
             </table>
          </div>
        </div>

        {/* Project Maturity & Limitations */}
        <div className="limitations-panel glass-card">
          <div className="p-header">
            <Info size={18} className="text-amber" />
            <h2>Research Context & System Limitations</h2>
          </div>
          <div className="l-body">
            <p className="l-text">
              <strong>Phase 1 Implementation:</strong> This system currently utilizes 
              <em> historically accurate simulation data</em> and <em>synthetic oceanographic datasets </em> 
              to demonstrate the core Adaptive ML Feedback Loop.
            </p>
            <ul className="l-list">
              <li><strong>Simulation Mode:</strong> No real fisherman data has been integrated into the live community dataset yet.</li>
              <li><strong>Probabilistic Nature:</strong> PFZ predictions are strictly probabilistic; they represent high-probability zones based on environmental correlation, not guaranteed catch.</li>
              <li><strong>Live Weather:</strong> Real-time marine weather is fetched via Open-Meteo, but local micro-currents may vary.</li>
            </ul>
            <div className="l-badge">
              ⚠️ STAGE: PRODUCTION-GRADE PROTOTYPE · EVALUATION ONLY
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .trips-container { min-height:100vh; background:#05080f; color:#e2e8f0; font-family:'Outfit', sans-serif; display:flex; flex-direction:column; }
        
        .dash-nav { height:64px; background:rgba(11,18,32,0.8); backdrop-filter:blur(20px); border-bottom:1px solid rgba(56,189,248,0.12); display:flex; align-items:center; justify-content:space-between; padding:0 24px; position:sticky; top:0; z-index:100; }
        .nav-left { display:flex; align-items:center; gap:20px; }
        .nav-logo { display:flex; align-items:center; gap:8px; }
        .logo-dot { width:10px; height:10px; background:#38bdf8; border-radius:50%; box-shadow:0 0 12px #38bdf8; }
        .logo-text { font-size:18px; font-weight:800; letter-spacing:-0.5px; }
        .logo-text span { color:#38bdf8; }
        .nav-divider { width:1px; height:24px; background:rgba(255,255,255,0.08); }
        .nav-links { display:flex; gap:8px; }
        .nav-link { text-decoration:none; color:#64748b; font-size:13px; font-weight:600; padding:6px 14px; border-radius:8px; transition:all 0.2s; }
        .nav-link.active { background:rgba(56,189,248,0.1); color:#38bdf8; }
        .nav-link:hover { color:#f1f5f9; }
        
        .nav-right { display:flex; align-items:center; gap:20px; }
        .nav-user-info { display:flex; align-items:center; gap:10px; }
        .nav-avatar { width:32px; height:32px; background:linear-gradient(135deg,#38bdf8,#0ea5e9); border-radius:50%; display:flex; align-items:center; justify-content:center; color:white; font-size:12px; font-weight:800; border:2px solid rgba(255,255,255,0.1); }
        .nav-user-name { font-size:12px; font-weight:700; color:#f1f5f9; }
        .nav-user-role { font-size:9px; color:#64748b; text-transform:uppercase; letter-spacing:0.5px; }
        .nav-logout-btn { background:transparent; border:none; color:#475569; font-size:18px; cursor:pointer; }
        
        .trips-body { flex:1; padding:24px; max-width:1200px; margin:0 auto; width:100%; display:flex; flex-direction:column; gap:24px; }
        .page-header-row { display:flex; align-items:flex-end; justify-content:space-between; margin-bottom:8px; }
        .page-title { font-size:28px; font-weight:800; display:flex; align-items:center; gap:12px; }
        .icon-main { color:#38bdf8; width:32px; height:32px; }
        .page-sub { color:#64748b; margin-top:4px; font-size:14px; }
        .demo-badge { background:rgba(251,191,36,0.1); border:1px solid rgba(251,191,36,0.2); border-radius:12px; padding:6px 14px; display:flex; align-items:center; gap:8px; color:#fbbf24; font-size:12px; font-weight:600; }
        
        .stats-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:20px; }
        .stat-card { background:#0b1220; border:1px solid rgba(255,255,255,0.06); border-radius:32px; padding:24px; position:relative; overflow:hidden; }
        .stat-card.cyan { border-color:rgba(6,182,212,0.2); background:linear-gradient(135deg,#0b1220,#0891b205); }
        .stat-card.emerald { border-color:rgba(16,185,129,0.2); background:linear-gradient(135deg,#0b1220,#05966905); }
        .stat-card.indigo { border-color:rgba(99,102,241,0.2); background:linear-gradient(135deg,#0b1220,#4f46e505); }
        .stat-card.rose { border-color:rgba(244,63,94,0.2); background:linear-gradient(135deg,#0b1220,#e11d4805); }
        .card-icon { position:absolute; top:20px; right:20px; width:20px; height:20px; opacity:0.5; }
        .stat-label { font-size:12px; color:#64748b; font-weight:600; }
        .stat-val { font-size:24px; font-weight:800; margin:6px 0; }
        .stat-tag { font-size:9px; text-transform:uppercase; letter-spacing:0.5px; color:#475569; font-weight:700; }
        
        .trips-main-grid { display:grid; grid-template-columns:1.8fr 1fr; gap:24px; }
        .glass-card { background:rgba(11,18,32,0.4); border:1px solid rgba(255,255,255,0.06); backdrop-filter:blur(20px); border-radius:24px; }
        .p-header { padding:20px; border-bottom:1px solid rgba(255,255,255,0.06); display:flex; align-items:center; gap:10px; }
        .p-header h2 { font-size:14px; font-weight:700; color:#f1f5f9; }
        .text-cyan { color:#38bdf8; }
        
        .charts-container { display:grid; grid-template-columns:1fr 1fr; gap:32px; padding:32px; }
        .chart-label { font-size:12px; color:#64748b; margin-bottom:16px; }
        .bar-stage { display:flex; align-items:flex-end; gap:24px; height:120px; border-bottom:1px solid rgba(255,255,255,0.06); }
        .bar-col { flex:1; display:flex; flex-direction:column; align-items:center; gap:8px; }
        .bar { width:100%; border-radius:4px 4px 0 0; transition:height 1s cubic-bezier(0.4, 0, 0.2, 1); }
        .bar.trad { background:rgba(255,255,255,0.08); }
        .bar.ai { background:#0ea5e9; box-shadow:0 0 20px #0ea5e940; }
        .bar.rose { background:#f43f5e; box-shadow:0 0 20px #f43f5e30; }
        .bar-name { font-size:10px; color:#475569; font-weight:700; text-transform:uppercase; }
        .ai-text { color:#38bdf8; }
        .chart-footer { margin-top:12px; text-align:center; font-weight:800; font-size:14px; }
        .improvement-text { color:#10b981; }
        .p-footer { padding:14px 20px; border-top:1px solid rgba(255,255,255,0.04); display:flex; align-items:center; gap:10px; font-size:12px; color:#64748b; font-style:italic; }
        
        .form-panel form { padding:20px; display:flex; flex-direction:column; gap:14px; }
        .form-field { display:flex; flex-direction:column; gap:6px; }
        .form-field label { font-size:10px; color:#64748b; text-transform:uppercase; font-weight:700; letter-spacing:0.5px; }
        .form-field input { background:rgba(5,8,15,0.6); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:10px 12px; color:white; font-size:13px; font-family:'Space Mono', monospace; outline:none; transition:border-color 0.2s; }
        .form-field input:focus { border-color:#38bdf8; }
        .form-row { display:grid; grid-template-columns:1fr 1fr; gap:14px; }
        .form-check { display:flex; align-items:center; gap:8px; margin:4px 0; }
        .form-check input { width:14px; height:14px; accent-color:#38bdf8; }
        .form-check label { font-size:12px; color:#94a3b8; cursor:pointer; }
        .submit-btn { background:linear-gradient(135deg,#0ea5e9,#38bdf8); border:none; border-radius:12px; padding:14px; color:white; font-weight:800; cursor:pointer; transition:transform 0.2s; box-shadow:0 10px 20px rgba(14,165,233,0.2); }
        .submit-btn:active { transform:scale(0.98); }
        .form-msg { font-size:12px; padding:10px; border-radius:8px; text-align:center; }
        .form-msg.success { background:rgba(16,185,129,0.1); color:#10b981; border:1px solid rgba(16,185,129,0.2); }
        .form-msg.error { background:rgba(244,63,94,0.1); color:#f43f5e; border:1px solid rgba(244,63,94,0.2); }
        
        .history-panel { margin-bottom:40px; }
        .table-wrapper { overflow-x:auto; }
        table { width:100%; border-collapse:collapse; min-width:600px; }
        th { text-align:left; padding:16px 20px; font-size:10px; text-transform:uppercase; color:#64748b; letter-spacing:1px; border-bottom:1px solid rgba(255,255,255,0.06); }
        td { padding:16px 20px; font-size:13px; color:#e2e8f0; border-bottom:1px solid rgba(255,255,255,0.03); }
        tr:hover td { background:rgba(255,255,255,0.02); }
        .text-emerald { color:#34d399; font-weight:700; }
        .empty-cell { text-align:center; color:#475569; padding:40px; font-style:italic; }
        .method-pill { font-size:10px; font-weight:700; padding:4px 10px; border-radius:20px; text-transform:uppercase; }
        .method-pill.ai { background:rgba(56,189,248,0.1); color:#38bdf8; border:1px solid rgba(56,189,248,0.2); }
        .method-pill.trad { background:rgba(255,255,255,0.05); color:#64748b; border:1px solid rgba(255,255,255,0.08); }
        
        @keyframes logoPulse { 0%{opacity:1} 50%{opacity:0.4} 100%{opacity:1} }
        
        .limitations-panel { margin-top: 24px; border-color: rgba(245, 158, 11, 0.2) !important; background: linear-gradient(135deg, rgba(11,18,32,0.4), rgba(245, 158, 11, 0.05)); }
        .text-amber { color: #f59e0b; }
        .l-body { padding: 20px; }
        .l-text { font-size: 14px; color: #e2e8f0; line-height: 1.6; margin-bottom: 16px; }
        .l-list { margin-left: 20px; margin-bottom: 20px; list-style-type: disc; color: #94a3b8; font-size: 13px; }
        .l-list li { margin-bottom: 8px; }
        .l-badge { display: inline-block; padding: 6px 12px; background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 8px; color: #f59e0b; font-size: 10px; font-weight: 800; letter-spacing: 1px; }

        @media (max-width:900px) {
          .trips-main-grid { grid-template-columns:1fr; }
          .charts-container { grid-template-columns:1fr; gap:20px; }
        }
      `}</style>
    </div>
  );
};

export default Trips;
