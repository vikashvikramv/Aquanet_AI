import { useEffect, useRef, useState } from "react";

export default function KPICard({ icon, title, value, unit, change, changeLabel, color = "#38bdf8", subtitle, live = false, onClick, tooltip }) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevVal = useRef(value);

  useEffect(() => {
    if (live && typeof value === "number") {
      const interval = setInterval(() => {
        const jitter = (Math.random() - 0.5) * 0.02 * value;
        setDisplayValue((value + jitter).toFixed(value % 1 === 0 ? 0 : 1));
      }, 7000);
      return () => clearInterval(interval);
    }
    setDisplayValue(value);
  }, [value, live]);

  const isPositive = parseFloat(change) > 0;

  const handleClick = (e) => {
    if (!onClick) return;
    // Ripple effect
    const card = e.currentTarget;
    const ripple = document.createElement('span');
    ripple.className = 'kpi-ripple';
    const rect = card.getBoundingClientRect();
    ripple.style.left = `${e.clientX - rect.left}px`;
    ripple.style.top = `${e.clientY - rect.top}px`;
    ripple.style.background = color;
    card.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
    onClick();
  };

  return (
    <div
      className={`kpi-card ${onClick ? 'kpi-clickable' : ''}`}
      style={{ "--accent": color }}
      onClick={handleClick}
      title={tooltip || ''}
    >
      <div className="kpi-top">
        <div className="kpi-icon-wrap">
          <span className="kpi-icon">{icon}</span>
          {live && <span className="kpi-live-dot" />}
        </div>
        {change !== undefined && (
          <div className="kpi-change" style={{ color: isPositive ? "#a3e635" : "#f43f5e" }}>
            <span>{isPositive ? "▲" : "▼"}</span>
            <span>{Math.abs(parseFloat(change))}%</span>
          </div>
        )}
      </div>

      <div className="kpi-value-row">
        <span className="kpi-value">{displayValue}</span>
        {unit && <span className="kpi-unit">{unit}</span>}
      </div>

      <div className="kpi-title-row">
        <div className="kpi-title">{title}</div>
        {onClick && <span className="kpi-arrow">→</span>}
      </div>
      {subtitle && <div className="kpi-subtitle">{subtitle}</div>}
      {changeLabel && (
        <div className="kpi-change-label">{changeLabel}</div>
      )}

      <div className="kpi-bar-track">
        <div
          className="kpi-bar-fill"
          style={{ width: `${change !== undefined ? Math.min(100, Math.abs(parseFloat(change)) * 5 + 40) : 60}%` }}
        />
      </div>

      <style>{`
        .kpi-card {
          background: linear-gradient(145deg, #0b1220, #0d1829);
          border: 1px solid rgba(var(--accent-rgb, 56,189,248), 0.12);
          border-radius: 16px;
          padding: 20px;
          position: relative;
          overflow: hidden;
          transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
          cursor: default;
        }

        .kpi-card.kpi-clickable {
          cursor: pointer;
        }

        .kpi-card.kpi-clickable:hover {
          transform: translateY(-4px) scale(1.02);
          border-color: var(--accent);
          box-shadow: 0 12px 40px rgba(0,0,0,0.4), 0 0 40px color-mix(in srgb, var(--accent) 15%, transparent);
        }

        .kpi-card.kpi-clickable:active {
          transform: translateY(-1px) scale(0.98);
        }
        
        .kpi-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, var(--accent), transparent);
          opacity: 0.5;
        }
        
        .kpi-card:hover {
          transform: translateY(-2px);
          border-color: rgba(56,189,248,0.3);
          box-shadow: 0 8px 40px rgba(0,0,0,0.3), 0 0 30px var(--accent)10;
        }
        
        .kpi-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 12px;
        }
        
        .kpi-icon-wrap {
          position: relative;
          display: inline-flex;
        }
        
        .kpi-icon {
          font-size: 24px;
          filter: drop-shadow(0 0 8px var(--accent));
        }
        
        .kpi-live-dot {
          position: absolute;
          top: -2px;
          right: -4px;
          width: 8px;
          height: 8px;
          background: #a3e635;
          border-radius: 50%;
          animation: livePulse 1.5s ease-in-out infinite;
        }
        
        @keyframes livePulse {
          0%,100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.7); }
        }
        
        .kpi-change {
          display: flex;
          align-items: center;
          gap: 3px;
          font-size: 12px;
          font-weight: 700;
          font-family: 'Space Mono', monospace;
          padding: 3px 8px;
          border-radius: 20px;
          background: rgba(255,255,255,0.04);
        }
        
        .kpi-value-row {
          display: flex;
          align-items: baseline;
          gap: 6px;
          margin-bottom: 4px;
        }
        
        .kpi-value {
          font-size: 32px;
          font-weight: 800;
          font-family: 'Space Mono', monospace;
          color: var(--accent);
          line-height: 1;
          letter-spacing: -1px;
          text-shadow: 0 0 20px var(--accent)60;
        }
        
        .kpi-unit {
          font-size: 14px;
          color: var(--accent);
          opacity: 0.7;
          font-family: 'Space Mono', monospace;
        }
        
        .kpi-title-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 2px;
        }

        .kpi-title {
          font-size: 13px;
          font-weight: 600;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .kpi-arrow {
          font-size: 14px;
          color: var(--accent);
          opacity: 0;
          transform: translateX(-4px);
          transition: opacity 0.25s, transform 0.25s;
        }

        .kpi-card.kpi-clickable:hover .kpi-arrow {
          opacity: 1;
          transform: translateX(0);
        }

        /* Ripple animation */
        .kpi-ripple {
          position: absolute;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          opacity: 0.4;
          transform: scale(0);
          animation: kpiRipple 0.6s ease-out forwards;
          pointer-events: none;
        }

        @keyframes kpiRipple {
          to {
            transform: scale(30);
            opacity: 0;
          }
        }
        
        .kpi-subtitle {
          font-size: 11px;
          color: #475569;
          margin-bottom: 4px;
        }
        
        .kpi-change-label {
          font-size: 11px;
          color: #475569;
          margin-bottom: 12px;
        }
        
        .kpi-bar-track {
          height: 3px;
          background: rgba(255,255,255,0.05);
          border-radius: 2px;
          margin-top: 12px;
          overflow: hidden;
        }
        
        .kpi-bar-fill {
          height: 100%;
          background: linear-gradient(90deg, var(--accent)60, var(--accent));
          border-radius: 2px;
          transition: width 1s ease;
          box-shadow: 0 0 8px var(--accent)80;
        }
      `}</style>
    </div>
  );
}
