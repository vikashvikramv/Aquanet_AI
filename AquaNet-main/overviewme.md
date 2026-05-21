# 🌊 AquaNet AI — Complete Project Brief

> **Satellite-Powered Fishing Zone Intelligence for Tamil Nadu Fishermen**
> A full-stack prototype that fuses satellite oceanography, machine learning, and real-time weather to help small-scale fishermen find fish, plan safe trips, and come home alive.

---

## Table of Contents

1. [Mission & Problem Statement](#1-mission--problem-statement)
2. [Technology Stack](#2-technology-stack)
3. [Project Structure](#3-project-structure)
4. [System Architecture & Data Flow](#4-system-architecture--data-flow)
5. [Backend Deep-Dive](#5-backend-deep-dive)
   - 5.1 FastAPI Application
   - 5.2 API Endpoints (All 6 Modules)
   - 5.3 Machine Learning Engine
   - 5.4 Route Optimization Algorithm
   - 5.5 Database Models (ORM)
   - 5.6 Security & Authentication
6. [Frontend Deep-Dive](#6-frontend-deep-dive)
   - 6.1 Login Page (Prototype)
   - 6.2 Fisherman Dashboard
   - 6.3 Interactive Map (FishingMap)
   - 6.4 Trips Page
   - 6.5 Alerts Page
   - 6.6 Admin Panel
   - 6.7 State Management (Zustand)
   - 6.8 Routing & Access Control
7. [Live External APIs](#7-live-external-apis)
8. [Offline-First Strategy](#8-offline-first-strategy)
9. [How to Run the Project](#9-how-to-run-the-project)
10. [Demo Walkthrough (How to Present)](#10-demo-walkthrough-how-to-present)
11. [Future Roadmap](#11-future-roadmap)

---

## 1. Mission & Problem Statement

**The Problem:**
Over 900,000 small-scale fishermen operate along the Tamil Nadu coast (Gulf of Mannar, Palk Bay, Palk Strait). They face:
- **Blind trips**: No access to satellite-derived fishing zone advisories (PFZ).
- **Safety risk**: IMD weather warnings don't reach them in actionable form before departure.
- **Economic loss**: Fuel wasted on unproductive zones; no data-driven trip planning.
- **Connectivity gaps**: 2G/3G at sea, no internet 80 km offshore.

**Our Solution — AquaNet AI:**
A web-based intelligence platform that:
1. Ingests satellite data (SST, Chlorophyll, SAR) from INSAT-3D, OCEANSAT-3, and Sentinel-1.
2. Runs a **Gradient Boosting ML model** to predict high-confidence fishing zones and species.
3. Computes **optimized multi-zone routes** with fuel estimates, ETAs, and GeoJSON paths.
4. Delivers **live weather advisories** and safety labels (SAFE / CAUTION / RESTRICTED).
5. Works **offline** via client-side persistence (Zustand + localStorage).

**Target Users:**
| Role | Description | Access |
|---|---|---|
| **Fisherman** | Small-scale vessel operator | Dashboard, Map, Trips, Alerts |
| **Fisheries Officer (Admin)** | Tamil Nadu Fisheries Dept. official | Admin Panel (System Health, Users, Sat Schedule, ML Metrics) |

---

## 2. Technology Stack

### Frontend
| Technology | Purpose |
|---|---|
| **React 18** | Component-based UI framework |
| **Vite** | Build tool & dev server (port 3000) |
| **React Router v6** | Client-side routing with protected routes |
| **Zustand** | Lightweight state management with `localStorage` persistence |
| **React Query** | Server-state caching (5-min stale time, retry logic) |
| **Leaflet.js** | Interactive maritime map with zone overlays |
| **Recharts** | SST, Chlorophyll, species, and trip analytics charts |
| **Open-Meteo API** | Live weather data (no API key required) |

### Backend
| Technology | Purpose |
|---|---|
| **FastAPI** | High-performance async Python web framework (port 8000) |
| **Uvicorn** | ASGI server |
| **SQLAlchemy 2.0** | Async ORM (PostgreSQL via `asyncpg`) |
| **Alembic** | Database migrations |
| **Pydantic v2** | Request/response validation & settings management |
| **scikit-learn 1.5** | Gradient Boosting ML predictor |
| **NumPy + Pandas** | Numerical computation & data manipulation |
| **python-jose** | JWT token creation & verification |
| **passlib + bcrypt** | Password hashing |
| **Redis** | Caching layer (optional) |

### Infrastructure
| Technology | Purpose |
|---|---|
| **Docker Compose** | Multi-container orchestration (frontend, backend, PostgreSQL, Redis) |
| **PostgreSQL** | Primary database (graceful fallback if unavailable) |
| **GZip Middleware** | Response compression for low-bandwidth connections |

---

## 3. Project Structure

```
d:\final\
├── frontend/                          # React + Vite application
│   ├── src/
│   │   ├── App.jsx                    # Router with ProtectedRoute & AdminRoute
│   │   ├── pages/
│   │   │   ├── Login.jsx              # Prototype sample login (2 role buttons)
│   │   │   ├── Dashboard.jsx          # Main fisherman dashboard (744 lines)
│   │   │   ├── ZoneDetail.jsx         # Individual zone deep-dive
│   │   │   ├── Trips.jsx              # Trip logging, stats, analytics charts
│   │   │   ├── Alerts.jsx             # Severity-filtered alert feed
│   │   │   └── Admin.jsx              # Officer panel (health, users, satellites)
│   │   ├── components/
│   │   │   ├── Map/FishingMap.jsx      # Leaflet map with 4 layer modes
│   │   │   ├── Dashboard/KPICard.jsx   # KPI stat cards with live updates
│   │   │   └── Charts/SSTChart.jsx     # SST + Chlorophyll chart components
│   │   ├── store/useStore.js           # Zustand persistent store
│   │   └── services/api.js             # Axios HTTP client layer
│   ├── package.json
│   └── vite.config.js
│
├── backend/                           # FastAPI + Python application
│   ├── app/
│   │   ├── main.py                    # FastAPI app, middleware, lifecycle, routers
│   │   ├── api/
│   │   │   ├── auth.py                # Login, Register, OTP, /me
│   │   │   ├── zones.py               # Zones CRUD, AI predict, route optimize
│   │   │   ├── satellite.py           # SST, Chlorophyll, SAR, satellite passes
│   │   │   ├── weather.py             # Current conditions, 5-day forecast, alerts, cyclones
│   │   │   ├── trips.py               # Trip CRUD + analytics
│   │   │   └── admin.py               # System health, users, sat schedule, ML metrics
│   │   ├── ml/
│   │   │   ├── predictor.py           # Gradient Boosting ensemble (304 lines)
│   │   │   └── route_optimizer.py     # Multi-objective route planner (189 lines)
│   │   ├── models/
│   │   │   └── models.py             # 7 SQLAlchemy ORM models
│   │   └── core/
│   │       ├── config.py              # Pydantic settings (env vars)
│   │       ├── database.py            # Async SQLAlchemy engine
│   │       └── security.py            # JWT + bcrypt + role guards
│   └── requirements.txt
│
├── docker-compose.yml                 # Full-stack Docker orchestration
├── README.md                          # Quick start guide
└── overviewme.md                      # ← YOU ARE HERE
```

---

## 4. System Architecture & Data Flow

### High-Level Architecture

```
┌──────────────────────────────────────────────────────────┐
│                    SATELLITE LAYER                        │
│  INSAT-3D (SST)  ·  OCEANSAT-3 (Chl-a)  ·  Sentinel-1  │
└────────────────────────┬─────────────────────────────────┘
                         │ Data Ingestion (CSV/JSON/NetCDF)
                         ▼
┌──────────────────────────────────────────────────────────┐
│                 FASTAPI BACKEND (:8000)                   │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────┐  │
│  │ Satellite API │  │ Weather API  │  │   Auth API    │  │
│  │ /api/satellite│  │ /api/weather │  │ /api/auth     │  │
│  └──────┬───────┘  └──────┬───────┘  └───────────────┘  │
│         │                 │                              │
│  ┌──────▼─────────────────▼──────┐  ┌───────────────┐  │
│  │     ML PREDICTOR ENGINE       │  │  Route Optim. │  │
│  │  Gradient Boosting Ensemble   │  │  Multi-Obj.   │  │
│  │  • Species classification     │  │  Scoring      │  │
│  │  • Confidence calibration     │  └───────────────┘  │
│  │  • Depth recommendation       │                      │
│  └──────────────┬────────────────┘                      │
│                 │                                        │
│  ┌──────────────▼────────────────┐                      │
│  │      ZONES API (/api/zones)   │                      │
│  │  • Zone listing + filtering   │                      │
│  │  • Prediction trigger         │                      │
│  │  • Route optimization         │                      │
│  │  • Zone temporal forecast     │                      │
│  └───────────────────────────────┘                      │
│                                                          │
│  ┌─────────────┐  ┌──────────┐  ┌──────────────────┐   │
│  │ Trips API   │  │ Admin API│  │ PostgreSQL + Redis│   │
│  │ /api/trips  │  │ /api/admin│ │ (optional)       │   │
│  └─────────────┘  └──────────┘  └──────────────────┘   │
└──────────────────────────┬───────────────────────────────┘
                           │ JSON API (JWT protected)
                           ▼
┌──────────────────────────────────────────────────────────┐
│                REACT FRONTEND (:3000)                     │
│                                                          │
│  ┌─────────┐ ┌───────────┐ ┌───────┐ ┌────────┐        │
│  │ Login   │ │ Dashboard │ │ Trips │ │ Alerts │        │
│  │ (Proto) │ │ + Map     │ │ +Log  │ │ +Filter│        │
│  └─────────┘ └───────────┘ └───────┘ └────────┘        │
│  ┌──────────┐ ┌───────────────────────────────┐         │
│  │ Admin    │ │ Zustand Store (localStorage)  │         │
│  │ Panel    │ │ user, token, zones, trips,    │         │
│  └──────────┘ │ weather, offline queue        │         │
│               └───────────────────────────────┘         │
└──────────────────────────────────────────────────────────┘
```

### Data Flow (End-to-End)

1. **Satellite orbits** pass over Tamil Nadu coast; INSAT-3D captures SST, OCEANSAT-3 captures Chlorophyll-a.
2. **Backend ingests** satellite data via `/api/satellite/ingest` (admin). The `satellite.py` module generates 100-point grids simulating 4 km (SST) and 1 km (Chl-a) resolution.
3. **ML Predictor** (`predictor.py`) processes 9 oceanographic features through a Gradient Boosting ensemble to output: zone confidence (0–100%), primary species, species probabilities, recommended depth, and validity window.
4. **Route Optimizer** (`route_optimizer.py`) takes the ML-scored zones and computes fuel-optimal waypoint sequences using modified nearest-neighbor with multi-criteria scoring.
5. **Frontend receives** JSON via REST API. Zustand caches the response. The map renders GeoJSON routes. Zone cards show live safety labels.
6. **Fisherman acts**: Plans a trip, logs catch, and the cycle repeats.

---

## 5. Backend Deep-Dive

### 5.1 FastAPI Application (`main.py`)

- **Middleware Stack**: CORS (ports 3000/5173 + Vercel), GZip compression (≥1000 bytes), timing header (`X-Process-Time`).
- **Lifecycle**: On startup, attempts PostgreSQL table creation. If DB unavailable, logs a warning and continues gracefully (all APIs still work via mock data).
- **Error Handling**: Custom 404 and 500 JSON error responses.
- **OpenAPI Docs**: Available at `/docs` (Swagger) and `/redoc` (ReDoc).

### 5.2 API Endpoints (All 6 Modules)

#### 🔐 Auth API (`/api/auth`)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/login` | JWT login with username/password |
| `POST` | `/register` | New fisherman registration |
| `GET` | `/me` | Current user profile (JWT required) |
| `POST` | `/otp/request` | Send OTP to phone (mock) |
| `POST` | `/otp/verify` | Verify 6-digit OTP (mock) |

#### 🎯 Zones API (`/api/zones`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | List all zones (filter by status, min confidence) |
| `GET` | `/nearest?lat=&lon=&limit=` | N nearest zones to a GPS coordinate |
| `GET` | `/{zone_id}` | Zone detail with ML species probabilities |
| `POST` | `/predict` | Run ML prediction on custom oceanographic input |
| `POST` | `/route` | Compute optimized multi-zone route |
| `GET` | `/{zone_id}/forecast` | Temporal drift forecast (Lagrangian model) |

**5 Active Zones:**

| ID | Name | Lat/Lon | Primary Species | Confidence |
|---|---|---|---|---|
| Z001 | Gulf of Mannar North | 9.18°N, 79.45°E | Indian Oil Sardine | 94% |
| Z002 | Palk Bay Central | 10.02°N, 79.88°E | Indian Mackerel | 87% |
| Z003 | Mannar Ridge | 8.75°N, 78.92°E | Yellowfin Tuna | 79% |
| Z004 | Tuticorin Shelf | 8.82°N, 78.15°E | Banana Prawn | 91% |
| Z005 | Rameshwaram Banks | 9.35°N, 79.35°E | Indian Anchovy | 83% |

#### 🛰️ Satellite API (`/api/satellite`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/sst` | Sea Surface Temperature grid (INSAT-3D, 4 km res, 100 points) |
| `GET` | `/chlorophyll` | Chlorophyll-a grid (OCEANSAT-3, 1 km res, 100 points) |
| `GET` | `/sar` | SAR surface slick & vessel detections (Sentinel-1) |
| `GET` | `/latest-pass` | Recent + upcoming satellite pass schedule |
| `POST` | `/ingest` | Admin: upload satellite data file (CSV/JSON/NetCDF/HDF5) |

#### 🌤️ Weather API (`/api/weather`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/current` | Live sea conditions (wind, wave, swell, visibility, Beaufort) |
| `GET` | `/forecast` | 24-hour hourly + 5-day daily forecast |
| `GET` | `/alerts` | Active IMD sea weather alerts |
| `GET` | `/cyclones` | Bay of Bengal cyclone tracking & forecast tracks |

#### 🚢 Trips API (`/api/trips`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | List all trips for current user |
| `POST` | `/` | Log a new trip (zone, species, catch, fuel, crew, revenue) |
| `PUT` | `/{trip_id}` | Update trip details |
| `DELETE` | `/{trip_id}` | Delete a trip |
| `GET` | `/analytics` | Aggregated analytics (success rate, best zone, AI adoption %) |

#### 🛡️ Admin API (`/api/admin`) — Requires admin role
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/users` | All registered users with trip stats & AI usage |
| `GET` | `/system-health` | Service status (API, DB, ML, Redis, satellite feeds) |
| `GET` | `/satellite-schedule` | Completed + upcoming satellite passes |
| `PATCH` | `/zones/{zone_id}` | Override zone status or confidence |
| `GET` | `/model-accuracy` | ML model metrics (accuracy, F1, per-species, calibration) |

### 5.3 Machine Learning Engine (`predictor.py`)

**Algorithm:** Gradient Boosting Ensemble (3 models)
- **Species Classifier**: GradientBoostingClassifier (150 trees, depth 4)
- **Confidence Classifier**: GradientBoostingClassifier (200 trees, depth 5) + CalibratedClassifierCV (3-fold)
- **Depth Regressor**: GradientBoostingRegressor (100 trees, depth 3)

**Training:**
- **Samples**: 2,000 synthetic Tamil Nadu coast oceanographic records
- **Generated on startup** — no separate training pipeline needed
- **Train/test split**: 80/20 with `random_state=42` for reproducibility
- **Fallback**: If `scikit-learn` is unavailable, a rule-based Gaussian-weighted scorer handles predictions

**9 Input Features:**
| Feature | Type | Description |
|---|---|---|
| SST (°C) | Float | Sea Surface Temperature |
| Chlorophyll-a (mg/m³) | Float | Phytoplankton concentration |
| Salinity (PSU) | Float | Ocean salinity |
| Wind Speed (kts) | Float | Surface wind speed |
| Wave Height (m) | Float | Significant wave height |
| SSH Anomaly (m) | Float | Sea surface height anomaly |
| Distance to Shelf (km) | Float | Distance to continental shelf break |
| Month (sin) | Float | Circular encoding of month |
| Month (cos) | Float | Circular encoding of month |

**Why Circular Encoding?** Months are cyclical (December→January). Sin/cos encoding captures this continuity so the model knows January and December are adjacent, not 11 months apart.

**Species Optima (Biological Priors):**
| Species | Optimal SST | Optimal Chl-a | Peak Months | Depth Range |
|---|---|---|---|---|
| Indian Oil Sardine | 27.0 ± 1.0°C | 4.25 ± 0.75 | Oct–Feb | 20–40m |
| Indian Mackerel | 26.0 ± 1.0°C | 3.75 ± 0.75 | Sep–Jan | 15–35m |
| Yellowfin Tuna | 28.5 ± 1.5°C | 2.75 ± 0.75 | Mar–Jun | 40–80m |
| Banana Prawn | 28.0 ± 1.0°C | 5.00 ± 1.00 | Nov–Mar | 10–25m |
| Indian Anchovy | 27.0 ± 1.0°C | 3.75 ± 0.75 | Year-round | 10–30m |

**Prediction Output:**
```json
{
  "confidence": 0.87,
  "confidence_pct": 87,
  "primary_species": "Indian Oil Sardine",
  "species_probabilities": { "Indian Oil Sardine": 0.42, "Indian Mackerel": 0.28, ... },
  "recommended_depth": "20-40m",
  "zone_tier": "HIGH",
  "valid_hours": 18,
  "features_used": { "sst": 27.3, "chlorophyll": 4.2, ... }
}
```

**Weather Penalty:** Confidence is multiplied by a weather penalty:
`penalty = max(0, 1 - (wind - 20)/20 - (wave - 2.0)/3.0)`
This ensures high-wind, high-wave periods reduce zone confidence even if oceanographic conditions are ideal.

### 5.4 Route Optimization Algorithm (`route_optimizer.py`)

**Multi-Objective Zone Scoring Formula:**
```
Score = (0.40 × Confidence) + (0.25 × 1/Distance) + (0.20 × CatchHistory) − (0.15 × WeatherRisk)
```

**Process:**
1. **Filter**: Remove zones with waves > 2.5m or wind > 25 kts (unsafe).
2. **Score**: Rank all safe zones using the formula above.
3. **Select top 5** zones by score.
4. **Sequence**: Apply modified nearest-neighbor to minimize total travel distance.
5. **Output**: Waypoints with cumulative ETAs, total fuel (4.5 L/hr default), return bearing, and a GeoJSON LineString for map rendering.

**Constants:** Vessel speed = 8 knots, Fuel consumption = 4.5 L/hr, 1 NM = 1.852 km.

### 5.5 Database Models (ORM — `models.py`)

7 SQLAlchemy models, production-ready schema:

| Model | Table | Key Fields |
|---|---|---|
| **User** | `users` | id, phone, username, password_hash, role (fisherman/officer/admin), port, vessel_reg, language |
| **FishingZone** | `fishing_zones` | id (Z001-Z099), name, lat, lon, radius_km, status, depth range |
| **ZonePrediction** | `zone_predictions` | zone_id (FK), sst, chlorophyll, salinity, wind, wave, ssh, confidence, species, model_version |
| **SatellitePass** | `satellite_passes` | satellite_name, pass_time, data_type, coverage_bbox, quality_pct, processed |
| **WeatherData** | `weather_data` | lat, lon, wind, wave, visibility, rain, pressure, source |
| **TripLog** | `trip_logs` | user_id (FK), zone_id (FK), departure, return, catch_kg, fuel, species, outcome, ai_zone_used |
| **Alert** | `alerts` | user_id (FK), severity (critical/warning/info), title, body, zone_id, expires_at |

### 5.6 Security & Authentication

- **JWT Tokens**: Created via `python-jose` with HS256, 24-hour expiry.
- **Password Hashing**: `passlib` with `bcrypt` backend.
- **Route Guards**:
  - `get_current_user`: Validates JWT on every protected endpoint. Extracts `user_id` and `role` from token payload.
  - `require_admin`: Extends `get_current_user` to also verify `role == "admin"`. Rejects non-admin tokens with HTTP 403.
- **Frontend guards mirror backend**: `ProtectedRoute` checks `isAuthenticated`, `AdminRoute` checks `user.role === "admin"`. Even if frontend guards are bypassed, **backend rejects unauthorized API calls**.

---

## 6. Frontend Deep-Dive

### 6.1 Login Page — Prototype (`Login.jsx`)

For the prototype demonstration, the original registration/OTP flow was replaced with **two prominent sample login buttons**:

- **"Log in as Fisherman"** → Injects mock user `Mariyan` (role: fisherman) into Zustand store → navigates to `/dashboard`.
- **"Log in as Fisheries Officer"** → Injects mock user `Kavitha Rajan` (role: admin) → navigates to `/admin`.

**Visual design preserved**: Animated ocean canvas background with 70 particles, wave simulation using sine functions, gradient overlays, and glowing brand elements.

### 6.2 Fisherman Dashboard (`Dashboard.jsx` — 744 lines)

The main operational interface. Contains:

**Top Navbar:**
- Live safety badge (SAFE/CAUTION/RESTRICTED based on weather)
- User greeting with avatar
- Navigation links: Map, Trips, Alerts
- Logout button

**Left Panel — Zones & Weather:**
- **Weather Strip**: Live conditions from Open-Meteo API (wave height, wind speed, SST, swell direction)
- **Best Departure Window**: Algorithmically computed from 24-hour forecast — finds the 3-hour window with lowest combined wave + wind
- **Tab Switcher**: Zones / Sources / Weather
- **Zone Cards**: 5 cards showing confidence %, species, distance, depth, SST with color-coded confidence bars
  - Each card has **"🗺️ Route"** button (navigates to `/zone/{id}`) and **"📋 Plan Trip"** button (navigates to `/trips?zone={id}`)
- **Sources Tab**: Live data source status (INSAT-3D, Sentinel-1, IMD, CMEMS) + SST/Chlorophyll charts
- **Weather Tab**: Current conditions + 7-day forecast

**Center Panel — Map:**
- Full Leaflet.js map with dark CartoDB basemap
- 5 zone circles color-coded by active layer
- **4 Layer Modes**: PFZ Zones (confidence), SST (temperature), Chlorophyll (concentration), Weather (wave height)
- Clicking a layer button recolors all zone circles and updates the legend live
- Port marker (Tuticorin Harbor) with pulsing animation
- Route line rendering when zone selected (dashed animated polyline)
- Current direction arrows overlay

**Right Panel — Live Intelligence Feed:**
- Scrollable real-time feed with satellite, AI, weather, and alert entries
- Auto-appends new entries every 8 seconds (simulated)
- Color-coded by source type

**Trip Planner Modal:**
- Opens from zone cards or route banner
- Shows: target species, distance, ETA (at 8 kts), estimated fuel, depth, AI confidence
- Departure time picker
- Sea conditions safety assessment (SAFE/CAUTION/RESTRICTED)

**Responsive Design:**
- Fixed-height panels with `overflow-y: auto` — no page scrolling
- Bottom navigation bar for mobile (Dashboard / Trips / Alerts / Profile)
- Adaptive grid layout

### 6.3 Interactive Map (`FishingMap.jsx`)

**Component props:** `selectedZone`, `onZoneSelect`, `activeLayer`, `onLayerChange`

**4 Layer Modes with live recoloring:**
| Layer | Color Logic |
|---|---|
| PFZ Zones | ≥85% → green, ≥70% → amber, <70% → red |
| SST | ≥28°C → red, ≥27°C → amber, <27°C → blue |
| Chlorophyll | ≥4.5 → dark green, ≥3 → light green, <3 → gray |
| Weather | ≥2.0m → red, ≥1.3m → amber, <1.3m → green |

**Dynamic Legend:** Title and items update to match the active layer.

**Zone labels:** Each zone shows its confidence % and ID, color-matched to the active layer.

### 6.4 Trips Page (`Trips.jsx`)

- **Deep-link support**: Arriving via `/trips?zone=Z001` auto-opens the trip form with that zone pre-selected
- **Trip Log Table**: Date, zone, species, catch (kg), fuel (L), duration, outcome badge
- **New Trip Form**: Zone dropdown, species, catch weight, fuel, duration, crew count, notes
- **Analytics Tab** with Recharts:
  - Monthly catch trend (bar chart)
  - Monthly fuel usage (line chart)
  - Summary stats: total catch, average per trip, total fuel, best zone

### 6.5 Alerts Page (`Alerts.jsx`)

- **7 pre-loaded alerts** spanning satellite, AI, weather, and cyclone sources
- **Severity filtering**: All / Active / Critical / Warning / Info
- **Dismiss functionality**: Individual alerts can be dismissed
- **Count badges** for each severity level
- **Color coding**: Critical → red, Warning → amber, Info → blue

### 6.6 Admin Panel (`Admin.jsx`)

**4 Tabs:**
1. **System Health**: Service status grid (API, Database, Redis, ML, Satellite feeds, IMD, INCOIS, SMS Gateway) with latency, uptime, and operational indicators
2. **Users**: Registered fishermen table with trip counts, total catch, AI zone usage %, and status badges
3. **Satellite Schedule**: 6 satellite passes (3 completed + 3 upcoming) from INSAT-3D, OCEANSAT-3, Sentinel-1A, EOS-06
4. **ML Metrics**: Model accuracy (87.3%), F1 score (0.826), per-species accuracy, Brier score (0.094), inference time (18ms), training samples (2,000)

**Admin Navbar**: AquaNet AI branding + Logout button.

### 6.7 State Management — Zustand Store (`useStore.js`)

**Persisted to `localStorage`** (survives browser close):
| State | Purpose |
|---|---|
| `user`, `token`, `isAuthenticated` | Auth session |
| `language` | EN / Tamil preference |
| `favoritedZones` | Bookmarked zones |
| `pendingTripUploads` | Offline trip queue |
| `lastSyncTime` | Last server sync timestamp |

**Volatile state** (resets on page load):
| State | Purpose |
|---|---|
| `selectedZoneId`, `activeMapLayer` | Map interaction |
| `zones` | Fetched zone data |
| `weatherAlerts`, `currentWeather` | Live weather |
| `sidePanel`, `offlineMode` | UI state |

### 6.8 Routing & Access Control (`App.jsx`)

| Route | Component | Guard |
|---|---|---|
| `/` | Login | Public |
| `/dashboard` | Dashboard | ProtectedRoute (any authenticated user) |
| `/zone/:id` | ZoneDetail | ProtectedRoute |
| `/trips` | Trips | ProtectedRoute |
| `/alerts` | Alerts | ProtectedRoute |
| `/admin` | Admin | AdminRoute (admin role only) |
| `*` | Redirect to `/` | — |

**React Query config**: 5-minute stale time, 1 retry, no refetch on window focus.

---

## 7. Live External APIs

The frontend Dashboard fetches **real-time data** from two free Open-Meteo APIs (no API key required):

**1. Open-Meteo Marine API**
- URL: `https://marine-api.open-meteo.com/v1/marine`
- Params: Tuticorin coordinates (8.7642°N, 78.1348°E)
- Returns: Wave height, wave direction, wave period, swell height
- Used for: Weather strip, safety labels, departure window

**2. Open-Meteo Forecast API**
- URL: `https://api.open-meteo.com/v1/forecast`
- Params: Same coordinates, hourly wind/temperature/humidity
- Returns: Wind speed, wind direction, temperature, relative humidity
- Used for: Wind data, forecasts, "Best Departure Window" computation

---

## 8. Offline-First Strategy

**Design principle**: A fisherman 80 km offshore with no internet should still see useful data.

| Layer | Mechanism | Duration |
|---|---|---|
| **Zustand Store** | `persist` middleware → `localStorage` | Survives browser close |
| **React Query Cache** | 5-minute `staleTime` + in-memory cache | Session-long |
| **Pending Trip Queue** | `pendingTripUploads` array with `_offline: true` flag | Until manual `clearPendingTrips()` |
| **Last Known Weather** | `currentWeather` persisted in store | Last fetched value |

**Offline sync workflow**:
1. Fisherman logs a trip at sea → stored in `pendingTripUploads` with timestamp.
2. Fisherman returns to port with connectivity.
3. App detects network → syncs pending trips to `/api/trips`.
4. On success → `clearPendingTrips()` empties the queue.

---

## 9. How to Run the Project

### Option A — Quick Start (Local Development)

**Terminal 1 — Backend:**
```bash
cd d:\final\backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd d:\final\frontend
npm install --legacy-peer-deps
npm run dev
```

**Access:**
- Frontend: http://localhost:3000
- Backend API Docs: http://localhost:8000/docs
- Backend ReDoc: http://localhost:8000/redoc

### Option B — Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

### Prototype Login
1. Open http://localhost:3000
2. Click **"Log in as Fisherman"** → Dashboard
3. Click **"Log in as Fisheries Officer"** → Admin Panel

No registration or OTP required for the prototype.

---

## 10. Demo Walkthrough (How to Present)

### Recommended Pitch (30 seconds)
> *"We built AquaNet AI — a system where satellite ocean data flows into an ML model that tells fishermen in Tamil Nadu exactly where to go, what they'll catch, and whether it's safe. The whole thing works on a 2G connection."*

### Step-by-Step Demo Flow

**1. Login (30 sec)**
- Show the animated ocean login page
- Click "Log in as Fisherman"
- Explain: *"In production, this uses OTP-based phone auth. For the prototype, we use sample login."*

**2. Dashboard Overview (2 min)**
- Point to the **weather strip**: *"This is live data from Open-Meteo — real wave height, wind speed, and sea surface temperature right now."*
- Point to the **"Best Departure Window"**: *"The system computed the safest 3-hour window from the 24-hour forecast."*
- Show the **zone cards**: *"5 AI-scored fishing zones. Z001 has 94% confidence for Indian Oil Sardine. The ML model evaluated SST, chlorophyll, wind, and seasonality."*
- Click a **"Plan Trip"** button: *"This pre-fills the trip logging page with the zone details."*

**3. Map Interaction (2 min)**
- Click each **layer button** (PFZ → SST → Chlorophyll → Weather): *"Watch the zone colors change. On SST mode, hot zones turn red. On Weather mode, dangerous wave areas turn red."*
- Point to the **legend** changing dynamically
- Click a zone on the map: *"A route line appears from Tuticorin Harbor with ETA and fuel estimate."*

**4. Admin Panel (1 min)**
- Logout → Login as **Fisheries Officer**
- Show **System Health**: *"Every microservice has a live status indicator."*
- Show **ML Metrics**: *"87.3% overall accuracy. 18ms inference time. Gradient Boosting — not deep learning — because we need explainability."*
- Show **Satellite Schedule**: *"Officers can see which satellites passed today and when the next one is coming."*

**5. Key Technical Points for Mentors**
- *"The ML model trains automatically on startup — no separate training pipeline."*
- *"Every satellite endpoint returns the exact JSON shape a real ISRO integration would return. Swapping mock for real is a one-function change."*
- *"The frontend persists state to localStorage. A fisherman 80 km offshore has stale but usable data."*
- *"The backend validates every JWT on every request. Frontend admin tabs are hidden, but even if bypassed, the backend rejects non-admin tokens."*

---

## 11. Future Roadmap

| Phase | Feature | Status |
|---|---|---|
| ✅ Phase 1 | Live weather integration (Open-Meteo) | Complete |
| ✅ Phase 2 | Responsive dashboard layout | Complete |
| ✅ Phase 3 | Trip planner, departure window, safety advisories | Complete |
| ✅ Phase 4 | SST/Chlorophyll charts, Sources tab | Complete |
| ✅ Phase 5 | Trips + Alerts pages | Complete |
| ✅ Phase 6 | Prototype sample login | Complete |
| ✅ Phase 7 | Project documentation | Complete |
| 🔲 Phase 8 | Real satellite data integration (MOSDAC/NRSC APIs) | Planned |
| 🔲 Phase 9 | Tamil language support (i18n) | Planned |
| 🔲 Phase 10 | SMS-based alerts to fishermen (Twilio/MSG91) | Planned |
| 🔲 Phase 11 | Mobile app (React Native / PWA) | Planned |
| 🔲 Phase 12 | PostgreSQL + Redis production deployment | Planned |

---

*AquaNet AI — Turning the tide with intelligence.* 🐟🛰️
