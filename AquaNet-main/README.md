# AquaNet AI 🐟🛰️

**Satellite-powered fishing zone prediction platform for Tamil Nadu fishermen**

---

## Quick Start

### Option A — Docker Compose (Recommended)

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs
- pgAdmin (optional): `docker compose --profile tools up` → http://localhost:5050

### Option B — Local Development

**Backend**
```bash
cd backend
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp ../.env.example .env
uvicorn app.main:app --reload --port 8000
```

**Frontend**
```bash
cd frontend
npm install
npm run dev
```

---

## Demo Login

| Role       | Username    | Password  |
|------------|-------------|-----------|
| Fisherman  | `fisherman1` | `fish123` |
| Admin      | `admin1`     | `admin123`|

> The backend auto-creates demo users on startup if they don't exist.

---

## Project Structure

```
aquanet-ai/
├── frontend/              React + Vite + TailwindCSS
│   └── src/
│       ├── pages/         Login, Dashboard, ZoneDetail, Trips, Alerts, Admin
│       ├── components/    FishingMap, KPICard, Charts
│       ├── services/      api.js (Axios)
│       └── store/         useStore.js (Zustand)
├── backend/               FastAPI + Python
│   └── app/
│       ├── api/           auth, zones, satellite, weather, trips, admin
│       ├── ml/            predictor.py, route_optimizer.py
│       ├── models/        SQLAlchemy ORM models
│       └── core/          config, database, security
├── docker-compose.yml
└── .env.example
```

---

## Key Features

- 🛰️ INSAT-3D / OCEANSAT-3 satellite data integration (mock + real API ready)
- 🤖 Gradient Boosting ML for zone confidence prediction (trains on startup)
- 🗺️ Leaflet interactive map with animated fishing zones
- 📊 Recharts dashboards for SST, Chlorophyll, species, weather
- 🔐 JWT auth with OTP support, bilingual (EN/Tamil)
- 📱 Offline-capable with local caching
- 🚢 Multi-objective route optimizer
- 🔔 IMD weather alerts integration
