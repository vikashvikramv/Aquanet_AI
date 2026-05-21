import { useState, useRef, useEffect } from "react";
import { useLocation } from "../../context/LocationProvider";

export default function HarborSelector({ compact = false }) {
  const { source, selectedHarbor, selectHarbor, useGps, gpsPermission, gpsError, position, HARBORS } = useLocation();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropRef = useRef(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => { if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = HARBORS.filter((h) =>
    h.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="hs-root" ref={dropRef}>
      <div className="hs-toggle-row">
        <button
          className={`hs-btn ${source === "gps" ? "active" : ""}`}
          onClick={() => { useGps(); setOpen(false); }}
        >
          📍 {source === "gps" ? "GPS Active" : "Use GPS"}
          {source === "gps" && position && (
            <span className="hs-coords">
              {position.lat.toFixed(4)}°N, {position.lon.toFixed(4)}°E
            </span>
          )}
        </button>
        <button
          className={`hs-btn ${source === "harbor" ? "active" : ""}`}
          onClick={() => setOpen(!open)}
        >
          ⚓ {source === "harbor" ? selectedHarbor.name : "Select Harbor"}
          <span className="hs-caret">{open ? "▲" : "▼"}</span>
        </button>
      </div>

      {gpsError && source === "gps" && (
        <div className="hs-error">⚠️ GPS: {gpsError}. Using harbor fallback.</div>
      )}

      {open && (
        <div className="hs-dropdown">
          <input
            className="hs-search"
            type="text"
            placeholder="🔍 Search harbors..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
          <div className="hs-list">
            {filtered.map((h) => (
              <button
                key={h.id}
                className={`hs-option ${selectedHarbor.id === h.id ? "selected" : ""}`}
                onClick={() => { selectHarbor(h); setOpen(false); setSearch(""); }}
              >
                <span className="hs-opt-name">⚓ {h.name}</span>
                <span className="hs-opt-coords">{h.lat.toFixed(4)}°N, {h.lon.toFixed(4)}°E</span>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="hs-empty">No harbors found</div>
            )}
          </div>
        </div>
      )}

      <style>{`
        .hs-root { position: relative; width: 100%; }
        .hs-toggle-row { display: flex; gap: 6px; }

        .hs-btn {
          flex: 1;
          padding: 8px 12px;
          background: rgba(5,8,15,0.6);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 8px;
          color: #94a3b8;
          font-family: 'Outfit', sans-serif;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          gap: 6px;
          white-space: nowrap;
        }

        .hs-btn.active {
          background: rgba(56,189,248,0.1);
          border-color: rgba(56,189,248,0.3);
          color: #38bdf8;
        }

        .hs-btn:hover { border-color: rgba(56,189,248,0.4); }

        .hs-coords {
          font-size: 9px;
          font-family: 'Space Mono', monospace;
          color: #475569;
          margin-left: 4px;
        }

        .hs-caret {
          font-size: 8px;
          margin-left: auto;
          opacity: 0.5;
        }

        .hs-error {
          margin-top: 4px;
          font-size: 10px;
          color: #fbbf24;
          padding: 4px 8px;
          background: rgba(251,191,36,0.08);
          border-radius: 4px;
        }

        .hs-dropdown {
          position: absolute;
          top: calc(100% + 4px);
          left: 0;
          right: 0;
          z-index: 500;
          background: #0b1220;
          border: 1px solid rgba(56,189,248,0.25);
          border-radius: 10px;
          box-shadow: 0 20px 40px rgba(0,0,0,0.5);
          overflow: hidden;
          animation: hsSlide 0.2s ease;
        }

        @keyframes hsSlide { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }

        .hs-search {
          width: 100%;
          padding: 10px 14px;
          background: transparent;
          border: none;
          border-bottom: 1px solid rgba(255,255,255,0.06);
          color: #e2e8f0;
          font-family: 'Outfit', sans-serif;
          font-size: 13px;
          outline: none;
        }

        .hs-search::placeholder { color: #334155; }

        .hs-list { max-height: 220px; overflow-y: auto; padding: 4px; }
        .hs-list::-webkit-scrollbar { width: 3px; }
        .hs-list::-webkit-scrollbar-thumb { background: rgba(56,189,248,0.2); border-radius: 2px; }

        .hs-option {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 10px 12px;
          background: transparent;
          border: none;
          border-radius: 6px;
          color: #e2e8f0;
          font-family: 'Outfit', sans-serif;
          font-size: 12px;
          cursor: pointer;
          transition: background 0.15s;
        }

        .hs-option:hover { background: rgba(56,189,248,0.08); }
        .hs-option.selected { background: rgba(56,189,248,0.12); color: #38bdf8; }

        .hs-opt-name { font-weight: 600; }
        .hs-opt-coords { font-size: 10px; color: #475569; font-family: 'Space Mono', monospace; }

        .hs-empty { padding: 16px; text-align: center; font-size: 12px; color: #475569; }
      `}</style>
    </div>
  );
}
