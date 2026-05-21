import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../store/useStore";

export default function Login() {
  const navigate = useNavigate();
  const { login, authLoading, authError, clearAuthError, isAuthenticated, user } = useStore();
  const canvasRef = useRef(null);

  // ── Form state ─────────────────────────────────────────────────────────────
  const [mode, setMode] = useState("select"); // 'select' | 'form'
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  // ── If already authenticated, redirect ─────────────────────────────────────
  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === "admin" ? "/admin" : "/dashboard", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // ── Clear errors when switching modes ──────────────────────────────────────
  useEffect(() => {
    clearAuthError();
  }, [mode, clearAuthError]);

  // ── Animated ocean canvas ──────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let animFrame;
    let time = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const particles = Array.from({ length: 70 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: Math.random() * 2 + 0.5,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      alpha: Math.random() * 0.5 + 0.1,
    }));

    const draw = () => {
      time += 0.005;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const grad = ctx.createRadialGradient(
        canvas.width * 0.3, canvas.height * 0.4, 0,
        canvas.width * 0.5, canvas.height * 0.5, canvas.width * 0.8
      );
      grad.addColorStop(0, "#071428");
      grad.addColorStop(0.5, "#05080f");
      grad.addColorStop(1, "#020408");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (let w = 0; w < 5; w++) {
        ctx.beginPath();
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.03 + w * 0.01})`;
        ctx.lineWidth = 1;
        for (let x = 0; x <= canvas.width; x += 3) {
          const y =
            canvas.height * (0.3 + w * 0.15) +
            Math.sin(x * 0.008 + time + w) * (20 + w * 8) +
            Math.sin(x * 0.015 + time * 1.3 + w) * 10;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      [[0.2, 0.3, "#38bdf8"], [0.7, 0.6, "#2dd4bf"], [0.5, 0.8, "#38bdf8"]].forEach(
        ([px, py, color]) => {
          const ox = canvas.width * px + Math.sin(time * 0.7) * 30;
          const oy = canvas.height * py + Math.cos(time * 0.5) * 20;
          const og = ctx.createRadialGradient(ox, oy, 0, ox, oy, 180);
          og.addColorStop(0, color + "18");
          og.addColorStop(1, "transparent");
          ctx.fillStyle = og;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      );

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 189, 248, ${p.alpha})`;
        ctx.fill();
      });

      animFrame = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animFrame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // ── Quick login: pre-fills credentials and submits ─────────────────────────
  const handleQuickLogin = async (role) => {
    const creds = role === "admin"
      ? { username: "admin1", password: "admin123" }
      : { username: "fisherman1", password: "fish123" };

    try {
      const user = await login(creds.username, creds.password);
      navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch {
      // Error is already in authError via store
    }
  };

  // ── Form submit ────────────────────────────────────────────────────────────
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) return;

    try {
      const user = await login(username, password);
      navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch {
      // Error is already in authError via store
    }
  };

  return (
    <div className="login-root">
      <canvas ref={canvasRef} className="ocean-canvas" />

      <div className="login-layout">
        {/* Left — branding */}
        <div className="brand-panel">
          <div className="logo-mark">
            <div className="logo-icon">
              <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="40" cy="40" r="38" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" className="logo-ring" />
                <path d="M14 42 Q40 18 66 42" stroke="#38bdf8" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <path d="M14 50 Q40 26 66 50" stroke="#2dd4bf" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.6" />
                <circle cx="40" cy="40" r="6" fill="#38bdf8" opacity="0.9" className="logo-pulse" />
                <circle cx="24" cy="44" r="3" fill="#2dd4bf" opacity="0.7" />
                <circle cx="56" cy="44" r="3" fill="#2dd4bf" opacity="0.7" />
                <path d="M35 34 L45 34 L40 27 Z" fill="#38bdf8" opacity="0.8" />
              </svg>
            </div>
            <div>
              <h1 className="logo-name">AquaNet<span> AI</span></h1>
              <p className="logo-sub">Satellite-Powered Fishing Intelligence</p>
            </div>
          </div>

          <p className="brand-desc">
            AI-powered predictions for Tamil Nadu &amp; Gulf of Mannar fishermen.
            Helping fishing communities find safe, productive zones using ISRO &amp; IMD data.
          </p>

          <div className="stats-row">
            {[
              { val: "247", label: "Active Zones", icon: "🎯" },
              { val: "12,400+", label: "Fishermen Using", icon: "🚢" },
              { val: "34%", label: "Avg Fuel Saved", icon: "⛽" },
            ].map((s) => (
              <div key={s.label} className="stat-chip">
                <span className="stat-icon">{s.icon}</span>
                <span className="stat-val">{s.val}</span>
                <span className="stat-label">{s.label}</span>
              </div>
            ))}
          </div>

          <div className="badge-row">
            {[
              { icon: "📡", text: "Works Offline at Sea" },
              { icon: "🛰️", text: "IMD & ISRO Data" },
              { icon: "🏛️", text: "CMFRI Certified" },
            ].map((b) => (
              <div key={b.text} className="badge-chip">
                <span>{b.icon}</span>
                <span>{b.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right — auth panel */}
        <div className="form-panel">
          <div className="form-card">
            {mode === "select" ? (
              <>
                <div className="form-header">
                  <h2 className="form-title">Welcome to AquaNet</h2>
                  <p className="form-hint">
                    Select your role for quick access, or sign in with credentials.
                  </p>
                </div>

                {/* Error message */}
                {authError && (
                  <div className="auth-error" id="login-error">
                    <span>⚠️</span> {authError}
                  </div>
                )}

                <div className="role-cards">
                  {/* Fisherman card */}
                  <button
                    className={`role-card fisherman-card ${authLoading ? "loading" : ""}`}
                    onClick={() => handleQuickLogin("fisherman")}
                    disabled={authLoading}
                    id="btn-fisherman-login"
                  >
                    <div className="role-card-inner">
                      <div className="role-avatar">🐟</div>
                      <div className="role-info">
                        <div className="role-title">Fisherman</div>
                        <div className="role-name">Muthu Krishnan</div>
                        <div className="role-sub">Vessel: MFB Muthumari · Tuticorin</div>
                      </div>
                      <div className="role-arrow">
                        {authLoading ? <span className="role-spinner" /> : "→"}
                      </div>
                    </div>
                    <div className="role-features">
                      <span>🗺️ Zone Map</span>
                      <span>🌊 Weather</span>
                      <span>✈️ Trip Log</span>
                      <span>🔔 Alerts</span>
                    </div>
                  </button>

                  <div className="divider-row">
                    <span className="divider-line" />
                    <span className="divider-or">or</span>
                    <span className="divider-line" />
                  </div>

                  {/* Admin card */}
                  <button
                    className={`role-card admin-card ${authLoading ? "loading" : ""}`}
                    onClick={() => handleQuickLogin("admin")}
                    disabled={authLoading}
                    id="btn-officer-login"
                  >
                    <div className="role-card-inner">
                      <div className="role-avatar">🏛️</div>
                      <div className="role-info">
                        <div className="role-title">Fisheries Officer</div>
                        <div className="role-name">TN Fisheries Officer</div>
                        <div className="role-sub">TN Fisheries Dept. · Admin Access</div>
                      </div>
                      <div className="role-arrow">
                        {authLoading ? <span className="role-spinner admin-spinner" /> : "→"}
                      </div>
                    </div>
                    <div className="role-features">
                      <span>📊 Analytics</span>
                      <span>👥 Users</span>
                      <span>📡 Satellite</span>
                      <span>⚙️ Control</span>
                    </div>
                  </button>
                </div>

                {/* Switch to manual login */}
                <button
                  className="switch-mode-btn"
                  onClick={() => setMode("form")}
                  id="btn-manual-login"
                >
                  🔑 Sign in with username & password
                </button>
              </>
            ) : (
              <>
                <div className="form-header">
                  <h2 className="form-title">Sign In</h2>
                  <p className="form-hint">
                    Enter your credentials to access AquaNet AI.
                  </p>
                </div>

                {/* Error message */}
                {authError && (
                  <div className="auth-error" id="login-error">
                    <span>⚠️</span> {authError}
                  </div>
                )}

                <form onSubmit={handleFormSubmit} className="login-form">
                  <div className="input-group">
                    <label htmlFor="username">Username</label>
                    <input
                      id="username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. fisherman1"
                      autoComplete="username"
                      disabled={authLoading}
                    />
                  </div>
                  <div className="input-group">
                    <label htmlFor="password">Password</label>
                    <input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      autoComplete="current-password"
                      disabled={authLoading}
                    />
                  </div>
                  <button
                    type="submit"
                    className="submit-btn"
                    disabled={authLoading || !username.trim() || !password.trim()}
                    id="btn-submit-login"
                  >
                    {authLoading ? (
                      <><span className="role-spinner" /> Signing in...</>
                    ) : (
                      "Sign In"
                    )}
                  </button>
                </form>

                <button
                  className="switch-mode-btn"
                  onClick={() => setMode("select")}
                >
                  ← Back to role selection
                </button>
              </>
            )}

            {/* Data sources strip */}
            <div className="data-strip">
              <span className="ds-label">Powered by</span>
              {["ISRO MOSDAC", "IMD", "CMEMS", "CMFRI"].map((src) => (
                <span key={src} className="ds-badge">{src}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .login-root {
          min-height: 100vh;
          background: #05080f;
          font-family: 'Outfit', sans-serif;
          color: #e2e8f0;
          overflow: hidden;
          position: relative;
        }

        .ocean-canvas {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
        }

        .login-layout {
          position: relative;
          z-index: 10;
          min-height: 100vh;
          display: grid;
          grid-template-columns: 1fr 1fr;
        }

        @media (max-width: 900px) {
          .login-layout { grid-template-columns: 1fr; }
          .brand-panel { display: none; }
        }

        /* Brand Panel */
        .brand-panel {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 60px 50px 60px 60px;
          gap: 32px;
        }

        .logo-mark { display: flex; align-items: center; gap: 20px; }
        .logo-icon {
          width: 80px; height: 80px;
          flex-shrink: 0;
          filter: drop-shadow(0 0 20px rgba(56,189,248,0.5));
        }
        .logo-ring { transform-origin: center; animation: spin 30s linear infinite; }
        .logo-pulse { animation: pulse-r 2s ease-in-out infinite; }

        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse-r { 0%,100%{opacity:0.9} 50%{opacity:1} }

        .logo-name {
          font-size: 36px; font-weight: 800; color: #f1f5f9;
          letter-spacing: -1px; line-height: 1;
        }
        .logo-name span { color: #38bdf8; }
        .logo-sub {
          font-size: 13px; color: #64748b;
          font-family: 'Space Mono', monospace; margin-top: 4px;
        }
        .brand-desc {
          font-size: 16px; color: #94a3b8;
          line-height: 1.65; max-width: 360px;
        }
        .stats-row { display: flex; gap: 16px; }
        .stat-chip {
          flex: 1;
          background: rgba(11,18,32,0.8);
          border: 1px solid rgba(56,189,248,0.15);
          border-radius: 12px; padding: 16px 12px;
          display: flex; flex-direction: column; align-items: center; gap: 4px;
          backdrop-filter: blur(8px); transition: border-color 0.2s;
        }
        .stat-chip:hover { border-color: rgba(56,189,248,0.4); }
        .stat-icon { font-size: 20px; }
        .stat-val {
          font-size: 20px; font-weight: 700; color: #38bdf8;
          font-family: 'Space Mono', monospace;
        }
        .stat-label {
          font-size: 10px; color: #64748b; text-align: center;
          text-transform: uppercase; letter-spacing: 0.5px;
        }
        .badge-row { display: flex; flex-direction: column; gap: 8px; }
        .badge-chip {
          display: flex; align-items: center; gap: 10px;
          font-size: 13px; color: #64748b;
        }

        /* Form Panel */
        .form-panel {
          display: flex; align-items: center; justify-content: center;
          padding: 40px 32px;
        }
        .form-card {
          width: 100%; max-width: 460px;
          background: rgba(11,18,32,0.85);
          border: 1px solid rgba(56,189,248,0.15);
          border-radius: 24px; padding: 40px;
          backdrop-filter: blur(20px);
          box-shadow: 0 40px 80px rgba(0,0,0,0.5), 0 0 60px rgba(56,189,248,0.05);
        }
        .form-header { margin-bottom: 28px; }
        .form-title {
          font-size: 26px; font-weight: 700; color: #f1f5f9;
          margin-bottom: 6px;
        }
        .form-hint { font-size: 14px; color: #64748b; line-height: 1.5; }

        /* Auth Error */
        .auth-error {
          display: flex; align-items: center; gap: 8px;
          padding: 12px 16px; margin-bottom: 16px;
          background: rgba(239, 68, 68, 0.1);
          border: 1px solid rgba(239, 68, 68, 0.3);
          border-radius: 12px;
          font-size: 13px; color: #fca5a5;
          animation: shake 0.4s ease-in-out;
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          75% { transform: translateX(6px); }
        }

        /* Role Cards */
        .role-cards { display: flex; flex-direction: column; gap: 0; }
        .role-card {
          width: 100%;
          background: rgba(5,8,15,0.7);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 16px; padding: 20px;
          cursor: pointer; text-align: left;
          transition: all 0.25s cubic-bezier(0.4,0,0.2,1);
          position: relative; overflow: hidden;
          font-family: 'Outfit', sans-serif;
        }
        .role-card::before {
          content: ''; position: absolute; inset: 0;
          opacity: 0; transition: opacity 0.25s; border-radius: 16px;
        }
        .fisherman-card::before {
          background: linear-gradient(135deg, rgba(56,189,248,0.06), rgba(45,212,191,0.04));
        }
        .admin-card::before {
          background: linear-gradient(135deg, rgba(167,139,250,0.06), rgba(199,210,254,0.04));
        }
        .role-card:hover:not(:disabled)::before { opacity: 1; }
        .fisherman-card:hover:not(:disabled) {
          border-color: rgba(56,189,248,0.45);
          box-shadow: 0 8px 32px rgba(56,189,248,0.12), 0 0 0 1px rgba(56,189,248,0.2);
          transform: translateY(-2px);
        }
        .admin-card:hover:not(:disabled) {
          border-color: rgba(167,139,250,0.45);
          box-shadow: 0 8px 32px rgba(167,139,250,0.12), 0 0 0 1px rgba(167,139,250,0.2);
          transform: translateY(-2px);
        }
        .role-card.loading { transform: translateY(-2px); cursor: wait; }
        .fisherman-card.loading { border-color: rgba(56,189,248,0.5); }
        .admin-card.loading { border-color: rgba(167,139,250,0.5); }
        .role-card:disabled { opacity: 0.7; }
        .role-card-inner {
          display: flex; align-items: center; gap: 16px;
          margin-bottom: 14px; position: relative; z-index: 1;
        }
        .role-avatar {
          font-size: 36px; width: 56px; height: 56px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 14px; flex-shrink: 0;
        }
        .fisherman-card .role-avatar {
          background: rgba(56,189,248,0.12); border: 1px solid rgba(56,189,248,0.2);
        }
        .admin-card .role-avatar {
          background: rgba(167,139,250,0.12); border: 1px solid rgba(167,139,250,0.2);
        }
        .role-info { flex: 1; }
        .role-title {
          font-size: 11px; font-weight: 700; letter-spacing: 1px;
          text-transform: uppercase; margin-bottom: 3px;
        }
        .fisherman-card .role-title { color: #38bdf8; }
        .admin-card .role-title { color: #a78bfa; }
        .role-name { font-size: 18px; font-weight: 700; color: #f1f5f9; margin-bottom: 3px; }
        .role-sub { font-size: 12px; color: #64748b; }
        .role-arrow {
          font-size: 22px; font-weight: 700; flex-shrink: 0;
          transition: transform 0.2s;
        }
        .fisherman-card .role-arrow { color: #38bdf8; }
        .admin-card .role-arrow { color: #a78bfa; }
        .role-card:hover:not(:disabled) .role-arrow { transform: translateX(4px); }
        .role-features {
          display: flex; gap: 8px; flex-wrap: wrap;
          position: relative; z-index: 1;
        }
        .role-features span {
          padding: 4px 10px; border-radius: 20px;
          font-size: 11px; font-weight: 600;
        }
        .fisherman-card .role-features span {
          background: rgba(56,189,248,0.08); color: #7dd3fc;
          border: 1px solid rgba(56,189,248,0.15);
        }
        .admin-card .role-features span {
          background: rgba(167,139,250,0.08); color: #c4b5fd;
          border: 1px solid rgba(167,139,250,0.15);
        }

        /* Spinner */
        .role-spinner {
          display: inline-block; width: 20px; height: 20px;
          border: 2px solid rgba(56,189,248,0.3);
          border-top-color: #38bdf8;
          border-radius: 50%;
          animation: spin-s 0.6s linear infinite;
        }
        .admin-spinner {
          border-color: rgba(167,139,250,0.3);
          border-top-color: #a78bfa;
        }
        @keyframes spin-s { to { transform: rotate(360deg); } }

        /* Divider */
        .divider-row {
          display: flex; align-items: center; gap: 12px; padding: 10px 0;
        }
        .divider-line { flex: 1; height: 1px; background: rgba(255,255,255,0.06); }
        .divider-or { font-size: 12px; color: #334155; font-weight: 500; }

        /* Switch mode button */
        .switch-mode-btn {
          display: block; width: 100%;
          margin-top: 20px; padding: 12px;
          background: transparent;
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 12px;
          color: #64748b; font-size: 13px;
          font-family: 'Outfit', sans-serif;
          cursor: pointer; transition: all 0.2s;
        }
        .switch-mode-btn:hover {
          border-color: rgba(56,189,248,0.3);
          color: #94a3b8;
          background: rgba(56,189,248,0.04);
        }

        /* Login form */
        .login-form { display: flex; flex-direction: column; gap: 16px; }
        .input-group { display: flex; flex-direction: column; gap: 6px; }
        .input-group label {
          font-size: 12px; font-weight: 600; color: #94a3b8;
          text-transform: uppercase; letter-spacing: 0.5px;
        }
        .input-group input {
          padding: 12px 16px;
          background: rgba(5,8,15,0.8);
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 12px;
          color: #f1f5f9; font-size: 15px;
          font-family: 'Outfit', sans-serif;
          outline: none; transition: border-color 0.2s;
        }
        .input-group input:focus {
          border-color: rgba(56,189,248,0.5);
          box-shadow: 0 0 0 3px rgba(56,189,248,0.1);
        }
        .input-group input::placeholder { color: #334155; }
        .input-group input:disabled { opacity: 0.5; }

        .submit-btn {
          display: flex; align-items: center; justify-content: center; gap: 8px;
          padding: 14px; margin-top: 4px;
          background: linear-gradient(135deg, #0ea5e9, #06b6d4);
          border: none; border-radius: 12px;
          color: #fff; font-size: 15px; font-weight: 700;
          font-family: 'Outfit', sans-serif;
          cursor: pointer; transition: all 0.2s;
        }
        .submit-btn:hover:not(:disabled) {
          box-shadow: 0 8px 24px rgba(14,165,233,0.3);
          transform: translateY(-1px);
        }
        .submit-btn:disabled {
          opacity: 0.5; cursor: not-allowed;
        }

        /* Data strip */
        .data-strip {
          display: flex; align-items: center; gap: 8px;
          flex-wrap: wrap; margin-top: 28px; padding-top: 20px;
          border-top: 1px solid rgba(255,255,255,0.06);
        }
        .ds-label {
          font-size: 11px; color: #334155;
          text-transform: uppercase; letter-spacing: 0.5px;
        }
        .ds-badge {
          padding: 3px 8px;
          background: rgba(56,189,248,0.06);
          border: 1px solid rgba(56,189,248,0.12);
          border-radius: 4px; font-size: 10px; color: #475569;
          font-family: 'Space Mono', monospace;
        }
      `}</style>
    </div>
  );
}
