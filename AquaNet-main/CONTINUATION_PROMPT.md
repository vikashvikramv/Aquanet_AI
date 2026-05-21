# AquaNet AI — Continuation Build Prompt
# Use this in a fresh Claude session to complete the project

---

You are a senior full-stack engineer building **AquaNet AI** — a satellite-powered fishing zone prediction platform for Tamil Nadu fishermen. 

## ✅ ALREADY BUILT — DO NOT REGENERATE THESE FILES

The following files are complete and working. Reference their interfaces only:

### Frontend (React + Vite + TailwindCSS)
- `frontend/src/pages/Login.jsx` — Ocean-animated login, bilingual EN/Tamil, OTP + password modes
- `frontend/src/pages/Dashboard.jsx` — Full dashboard: navbar, 4 KPI cards, Leaflet map, zone list panel, data sources panel, live feed panel
- `frontend/src/pages/ZoneDetail.jsx` — Zone analysis with SST/Chl/Species/Weather recharts + route card
- `frontend/src/pages/Trips.jsx` — Trip log table + add trip form + monthly analytics charts
- `frontend/src/pages/Alerts.jsx` — Alerts list with severity badges, filter bar, dismiss
- `frontend/src/components/Map/FishingMap.jsx` — Leaflet dark-tile map, zone circles, port marker, animated route polyline, popups
- `frontend/src/components/Dashboard/KPICard.jsx` — Animated KPI card with live jitter, change badge, progress bar
- `frontend/src/components/Charts/SSTChart.jsx` — Exports: SSTChart, ChlorophyllChart, SpeciesChart, WeatherChart (Recharts)
- `frontend/src/services/api.js` — Axios instance + authAPI, zonesAPI, satelliteAPI, weatherAPI, tripsAPI, adminAPI, offlineCache
- `frontend/src/store/useStore.js` — Zustand store: user, selectedZoneId, activeMapLayer, zones, language, offlineMode, pendingTripUploads
- `frontend/package.json` — All deps: react, react-router-dom, axios, @tanstack/react-query, zustand, recharts, leaflet, react-leaflet
- `frontend/vite.config.js` — Vite config with /api proxy to localhost:8000

### Backend (FastAPI + Python)
- `backend/app/main.py` — FastAPI app: CORS, GZip, timing middleware, all routers mounted, startup DB init, /health endpoint
- `backend/app/core/config.py` — Pydantic Settings: DB URL, JWT secret, CMEMS/IMD API keys, region bounds, vessel defaults
- `backend/app/core/database.py` — Async SQLAlchemy engine, AsyncSession, Base, get_db dependency
- `backend/app/core/security.py` — bcrypt hashing, JWT create/decode, get_current_user, require_admin dependencies
- `backend/app/models/models.py` — SQLAlchemy models: User, FishingZone, ZonePrediction, SatellitePass, WeatherData, TripLog, Alert
- `backend/app/api/auth.py` — POST /login, POST /register, GET /me, POST /otp/request, POST /otp/verify
- `backend/app/api/zones.py` — GET /zones, GET /zones/nearest, GET /zones/{id}, POST /zones/predict, POST /zones/route, GET /zones/{id}/forecast. Uses FishingZonePredictor + RouteOptimizer. Includes 5 mock zones (Z001–Z005) Tamil Nadu coast + Haversine distance calc

## 🔴 GENERATE THESE FILES NOW — COMPLETE, NO PLACEHOLDERS

### 1. `backend/app/ml/predictor.py`
Complete Python ML module. EXACT class structure required:

```python
class FishingZonePredictor:
    """
    Gradient Boosting ensemble for fishing zone confidence prediction.
    Trained on synthetic Tamil Nadu coast oceanographic data.
    """
    def __init__(self):
        self.confidence_model = GradientBoostingClassifier(n_estimators=200, max_depth=5)
        self.species_model = GradientBoostingClassifier(n_estimators=150)
        self.depth_model = GradientBoostingRegressor(n_estimators=100)
        self.scaler = StandardScaler()
        self.calibrated_model = None  # CalibratedClassifierCV wrapper
        self.is_trained = False
        self.species_list = [
            'Indian Oil Sardine', 'Indian Mackerel', 
            'Yellowfin Tuna', 'Banana Prawn', 'Indian Anchovy'
        ]
    
    def generate_training_data(self) -> pd.DataFrame:
        """
        Generate 2000 synthetic samples with realistic oceanographic ranges:
        - SST: 24–32°C (Tamil Nadu coast annual range)
        - Chlorophyll-a: 0.5–8.0 mg/m³ 
        - Salinity: 30–35 PSU
        - Wind speed: 5–35 knots
        - Wave height: 0.3–4.0 m
        - SSH anomaly: -0.3 to +0.3 m
        - Month: 1–12 (seasonal encoding)
        - Distance from shelf break: 0–200 km
        Each species has a distinct ecological niche encoded as probability weights.
        Target label = species index (0–4). Confidence = Gaussian noise on ecological fit.
        """
        pass
    
    def train(self) -> dict:
        """Train all models, return accuracy metrics dict"""
        pass
    
    def predict(self, sst: float, chlorophyll: float, salinity: float,
                wind_speed: float, wave_height: float, month: int,
                ssh_anomaly: float = 0.0) -> dict:
        """
        Returns:
        {
          "confidence": float,          # 0.0–1.0
          "confidence_pct": int,        # 0–100
          "primary_species": str,
          "species_probabilities": dict, # {species: probability}
          "recommended_depth": str,     # e.g. "20-40m"
          "zone_tier": str,             # "HIGH" | "MEDIUM" | "LOW"
          "valid_hours": int,           # prediction validity window
          "features_used": dict         # echo back normalized features
        }
        """
        pass
    
    def get_species_probabilities(self, sst, chlorophyll, salinity, 
                                   wind_speed, month) -> dict:
        pass
    
    def get_confidence(self, features: list) -> float:
        pass
    
    def save_model(self, path: str): pass
    def load_model(self, path: str): pass
```

Implementation notes:
- Call `self.train()` automatically in `__init__` (train on init using synthetic data)
- Species ecological optima to encode:
  - Sardine: SST 26–28°C, Chl 3.5–5.0, Oct–Feb peak
  - Mackerel: SST 25–27°C, Chl 3.0–4.5, Sep–Jan peak
  - Tuna: SST 27–30°C, Chl 2.0–3.5, Mar–Jun peak
  - Prawn: SST 27–29°C, Chl 4.0–6.0, bottom dweller, Nov–Mar peak
  - Anchovy: SST 26–28°C, Chl 3.0–4.5, year-round
- Use `np.random.seed(42)` for reproducibility
- If sklearn not available, gracefully fall back to rule-based scoring

---

### 2. `backend/app/ml/route_optimizer.py`
Complete route optimization module:

```python
class RouteOptimizer:
    """
    Multi-objective route optimization for fishing vessels.
    Algorithm: Modified nearest-neighbor with multi-criteria scoring.
    """
    VESSEL_SPEED_KNOTS = 8.0
    FUEL_L_PER_HR = 4.5
    
    def optimize(self, port: tuple, zones: list, 
                 vessel_speed_knots: float = 8.0) -> dict:
        """
        Returns:
        {
          "waypoints": [{"lat","lon","name","eta","cumulative_km"}],
          "total_distance_km": float,
          "total_time_hrs": float,
          "total_fuel_l": float,
          "return_bearing_deg": float,
          "scored_zones": [{"zone_id","score","rank"}],
          "route_geojson": dict   # GeoJSON LineString
        }
        """
        pass
    
    def score_zone(self, zone: dict, port: tuple) -> float:
        """
        score = (0.40 × confidence) + (0.25 × 1/normalized_distance) 
              + (0.20 × catch_history_factor) - (0.15 × weather_risk)
        """
        pass
    
    def filter_unsafe_zones(self, zones: list) -> list:
        """Remove zones where wave_height > 2.5m OR wind_speed > 25 knots"""
        pass
    
    @staticmethod
    def haversine_km(lat1, lon1, lat2, lon2) -> float:
        pass
    
    @staticmethod  
    def bearing_deg(lat1, lon1, lat2, lon2) -> float:
        pass
    
    @staticmethod
    def eta_string(hours: float) -> str:
        """Convert decimal hours to '2h 30m' format"""
        pass
```

---

### 3. `backend/app/api/satellite.py`
Full satellite data router. Endpoints:
- `GET /api/satellite/sst` — Returns mock SST grid (5×5 lat/lon grid for Gulf of Mannar, values 25–30°C)
- `GET /api/satellite/chlorophyll` — Mock Chl-a grid (0.5–6.0 mg/m³)
- `GET /api/satellite/sar` — Mock SAR surface slick detection results
- `GET /api/satellite/latest-pass` — Latest satellite pass info
- `POST /api/satellite/ingest` — Admin: accept file upload (CSV/JSON), validate, store (mock response)

Mock SST grid format:
```json
{
  "data_type": "SST",
  "satellite": "INSAT-3D",
  "timestamp": "2024-12-08T06:42:00Z",
  "grid": [
    {"lat": 8.0, "lon": 78.0, "value": 27.4},
    ...
  ],
  "units": "°C",
  "resolution_km": 4,
  "quality_pct": 98
}
```
Generate a 10×10 grid covering lat 8–13°N, lon 77–82°E with realistic values.
Require admin role for ingest endpoint.

---

### 4. `backend/app/api/weather.py`
Weather data router. Endpoints:
- `GET /api/weather/current` — Current conditions for Gulf of Mannar
- `GET /api/weather/forecast` — 5-day hourly forecast (simulate 24 data points)
- `GET /api/weather/alerts` — Active IMD alerts
- `GET /api/weather/cyclones` — Cyclone tracking data

Return realistic mock data with:
- Wind: 10–25 kts range
- Waves: 0.8–2.5m
- Visibility: 5–15 km  
- Include risk assessment: `risk_level: "safe" | "caution" | "unsafe"`
- Weather alerts include: type, severity, affected_zones, issued_by (IMD)

---

### 5. `backend/app/api/trips.py`
Trip logging router. Endpoints:
- `GET /api/trips` — Get current user's trip history (return 6 mock trips)
- `POST /api/trips` — Create new trip log
- `PUT /api/trips/{id}` — Update trip
- `DELETE /api/trips/{id}` — Delete trip
- `GET /api/trips/analytics` — Aggregated stats: total_catch_kg, total_fuel_l, avg_catch_per_trip, success_rate_pct, best_zone, monthly_breakdown (array of 6 months)

Trips must be user-scoped (use get_current_user dependency).

---

### 6. `backend/app/api/admin.py`
Admin-only router (all endpoints require require_admin dependency). Endpoints:
- `GET /api/admin/users` — All registered fishermen with stats
- `GET /api/admin/system-health` — System health object with all service statuses
- `GET /api/admin/satellite-schedule` — Upcoming satellite passes schedule
- `PATCH /api/admin/zones/{id}` — Update zone status
- `GET /api/admin/model-accuracy` — ML model accuracy metrics

System health format:
```json
{
  "overall": "healthy",
  "services": {
    "api": {"status": "operational", "latency_ms": 12},
    "database": {"status": "operational", "connections": 8},
    "ml_service": {"status": "operational", "last_prediction": "2min ago"},
    "redis": {"status": "operational"},
    "insat_feed": {"status": "online", "last_pass": "06:42 IST"},
    "imd_api": {"status": "online", "updated": "5min ago"}
  },
  "total_users": 124,
  "active_zones": 5,
  "predictions_today": 47
}
```

---

### 7. `frontend/src/pages/Admin.jsx`
Admin panel page with dark maritime theme matching rest of app. Include:
- **Stats row**: Total Users | Active Zones | AI Predictions Today | System Status
- **System Health panel**: Card showing each service (API, DB, ML, Redis, INSAT, IMD) with green/amber/red status dots
- **Users table**: Registration date, name, phone, zone, last trip, status badge (Active/Inactive)
- **Satellite Schedule table**: Satellite name, pass time, coverage, data type, status (Scheduled/Completed)
- **ML Model Accuracy card**: Accuracy %, Precision@3, Training samples, Last retrain date
- **Upload data button**: File upload area for satellite data (CSV/JSON), calls satelliteAPI.ingestData()
Use same CSS-in-JS style as other pages (Outfit + Space Mono fonts, #05080f background, #38bdf8 accent, no external CSS files).

---

### 8. `frontend/src/App.jsx`
React Router v6 app with these routes:
```jsx
/ → <Login />
/dashboard → <Dashboard /> (protected)
/zone/:id → <ZoneDetail /> (protected)
/trips → <Trips /> (protected)
/alerts → <Alerts /> (protected)
/admin → <Admin /> (protected, admin only)
```

Include:
- `ProtectedRoute` component — checks `useStore` isAuthenticated, redirects to `/` if not
- `AdminRoute` component — checks role === 'admin'
- React Query `QueryClientProvider` wrapping the app
- `QueryClient` with 5min staleTime, retry: 1

---

### 9. `frontend/src/main.jsx`
Standard Vite React entry with QueryClientProvider + BrowserRouter.

---

### 10. `backend/requirements.txt`
Complete pip requirements:
```
fastapi==0.111.0
uvicorn[standard]==0.30.1
sqlalchemy[asyncio]==2.0.31
asyncpg==0.29.0
alembic==1.13.2
pydantic==2.8.2
pydantic-settings==2.3.4
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
python-multipart==0.0.9
redis==5.0.7
scikit-learn==1.5.1
numpy==1.26.4
pandas==2.2.2
httpx==0.27.0
python-dotenv==1.0.1
pytest==8.3.2
pytest-asyncio==0.23.8
```

---

### 11. `docker-compose.yml`
Complete multi-service compose file:
- `frontend` service: Node 20 alpine, port 3000, `npm run dev`, volume mount
- `backend` service: Python 3.11 slim, port 8000, `uvicorn app.main:app --reload --host 0.0.0.0`, depends_on postgres + redis
- `postgres` service: postgres:16-alpine, database `aquanet_db`, user `aquanet`, pass `aquanet_pass`, volume `pgdata`, port 5432
- `redis` service: redis:7-alpine, port 6379
- `pgadmin` service (optional): dpage/pgadmin4, port 5050
- Networks: `aquanet-network` (bridge)
- All environment variables via `.env` file reference

---

### 12. `.env.example`
```env
# App
SECRET_KEY=your-super-secret-key-minimum-32-characters-here
DEBUG=false
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173

# Database
DATABASE_URL=postgresql+asyncpg://aquanet:aquanet_pass@postgres:5432/aquanet_db
POSTGRES_USER=aquanet
POSTGRES_PASSWORD=aquanet_pass
POSTGRES_DB=aquanet_db

# Redis
REDIS_URL=redis://redis:6379

# Satellite APIs (get from respective portals)
CMEMS_USER=your_cmems_username
CMEMS_PASS=your_cmems_password
MOSDAC_API_KEY=your_mosdac_key
NASA_EARTHDATA_TOKEN=your_earthdata_token

# Weather
IMD_API_KEY=your_imd_key

# SMS Gateway
SMS_API_KEY=your_msg91_or_twilio_key
SMS_FROM=AQUANET

# ML
MODEL_PATH=./app/ml/models/fishing_predictor.pkl
MIN_CONFIDENCE_THRESHOLD=0.60

# Frontend
VITE_API_URL=http://localhost:8000
```

---

## 🎨 DESIGN SYSTEM (apply consistently to ALL pages)

```css
/* Color palette */
--bg:       #05080f    /* deep ocean black - page background */
--surface:  #0b1220    /* dark navy - cards, panels */
--sky:      #38bdf8    /* cyan blue - primary accent, links, highlights */
--teal:     #2dd4bf    /* teal - secondary accent */
--lime:     #a3e635    /* green - safe/positive/HIGH confidence */
--amber:    #fbbf24    /* amber - medium/warning/caution */
--rose:     #f43f5e    /* red - danger/alert/CRITICAL */

/* Typography */
font-family: 'Outfit', sans-serif;          /* UI text */
font-family: 'Space Mono', monospace;       /* numbers, codes, labels */

/* Google Fonts import (add to every page) */
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap');

/* Borders */
border: 1px solid rgba(56,189,248,0.12);   /* default card border */
border: 1px solid rgba(56,189,248,0.25);   /* highlighted border */

/* Shadows */  
box-shadow: 0 40px 80px rgba(0,0,0,0.5);   /* card shadow */
box-shadow: 0 0 20px rgba(56,189,248,0.3); /* glow effect */
```

---

## 📁 EXACT FILE OUTPUT ORDER

Generate in this exact sequence to fit within context:
1. `backend/app/ml/predictor.py` (most complex — do first)
2. `backend/app/ml/route_optimizer.py`
3. `backend/app/api/satellite.py`
4. `backend/app/api/weather.py`  
5. `backend/app/api/trips.py`
6. `backend/app/api/admin.py`
7. `frontend/src/pages/Admin.jsx`
8. `frontend/src/App.jsx`
9. `frontend/src/main.jsx`
10. `backend/requirements.txt`
11. `docker-compose.yml`
12. `.env.example`

---

## ⚡ CRITICAL RULES

1. **NO placeholders** — every function must be fully implemented, not `pass` or `# TODO`
2. **All CSS inline** — use CSS-in-JS (`<style>` tags inside components) matching the design system above — no Tailwind classes, no external CSS imports
3. **All data is mock** — no real API keys needed; every endpoint returns complete, realistic mock JSON
4. **ML trains on init** — `FishingZonePredictor.__init__` calls `generate_training_data()` then `train()` automatically, logs accuracy to console
5. **Offline-safe** — API endpoints return 200 with mock data even without real satellite feeds
6. **Tamil Nadu specific** — all coordinates, species names, and weather ranges must be realistic for Gulf of Mannar region
7. **Production patterns** — use proper async/await, dependency injection, Pydantic validation, error handling with HTTPException
8. **Match existing interfaces** — Admin.jsx must import from `../services/api.js` (adminAPI, satelliteAPI), use `useStore` from `../store/useStore.js`

---

## 🗂️ COMPLETE PROJECT STRUCTURE (for reference)

```
aquanet-ai/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map/FishingMap.jsx          ✅ DONE
│   │   │   ├── Dashboard/KPICard.jsx       ✅ DONE  
│   │   │   └── Charts/SSTChart.jsx         ✅ DONE
│   │   ├── pages/
│   │   │   ├── Login.jsx                   ✅ DONE
│   │   │   ├── Dashboard.jsx               ✅ DONE
│   │   │   ├── ZoneDetail.jsx              ✅ DONE
│   │   │   ├── Trips.jsx                   ✅ DONE
│   │   │   ├── Alerts.jsx                  ✅ DONE
│   │   │   └── Admin.jsx                   🔴 GENERATE
│   │   ├── services/api.js                 ✅ DONE
│   │   ├── store/useStore.js               ✅ DONE
│   │   ├── App.jsx                         🔴 GENERATE
│   │   └── main.jsx                        🔴 GENERATE
│   ├── package.json                        ✅ DONE
│   └── vite.config.js                      ✅ DONE
│
├── backend/
│   ├── app/
│   │   ├── main.py                         ✅ DONE
│   │   ├── api/
│   │   │   ├── auth.py                     ✅ DONE
│   │   │   ├── zones.py                    ✅ DONE
│   │   │   ├── satellite.py                🔴 GENERATE
│   │   │   ├── weather.py                  🔴 GENERATE
│   │   │   ├── trips.py                    🔴 GENERATE
│   │   │   └── admin.py                    🔴 GENERATE
│   │   ├── models/models.py                ✅ DONE
│   │   ├── core/
│   │   │   ├── config.py                   ✅ DONE
│   │   │   ├── database.py                 ✅ DONE
│   │   │   └── security.py                 ✅ DONE
│   │   └── ml/
│   │       ├── predictor.py                🔴 GENERATE
│   │       └── route_optimizer.py          🔴 GENERATE
│   └── requirements.txt                    🔴 GENERATE
│
├── docker-compose.yml                      🔴 GENERATE
└── .env.example                            🔴 GENERATE
```

Begin generating now, starting with `backend/app/ml/predictor.py`.
