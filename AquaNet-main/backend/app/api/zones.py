"""
Fishing Zones API — Production-grade endpoints.
All data flows through: CSV → Weather → ML → Response.
No random values, no hardcoded zone data.
"""

from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import math
import logging

logger = logging.getLogger(__name__)

from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import logging
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.core.database import get_db
from app.models.models import User
from app.services.zone_service import (
    get_all_zones,
    get_zone_detail,
    get_nearest_zones,
    run_prediction,
    haversine_km,
    TRUST_MESSAGE,
)
from app.data.ocean_loader import get_ocean_data, get_zone_by_id
from app.ml.predictor import FishingZonePredictor
from app.ml.route_optimizer import RouteOptimizer, optimize_route

router = APIRouter()
logger = logging.getLogger(__name__)
optimizer = RouteOptimizer()

# ─── Port Configuration ───────────────────────────────────────────────────────
DEFAULT_PORT = {"lat": 8.7642, "lon": 78.1348, "name": "Tuticorin"}

# ─── Schemas ─────────────────────────────────────────────────────────────────

class ZoneResponse(BaseModel):
    id: str
    name: str
    lat: float
    lon: float
    confidence: float
    primary_species: Optional[str] = None
    sst: Optional[float] = None
    chlorophyll: Optional[float] = None
    distance_km: Optional[float] = None
    depth_range: Optional[str] = None
    status: str
    wave_height: Optional[float] = None
    wind_speed: Optional[float] = None
    species_probabilities: Optional[Dict] = None
    valid_hours: Optional[int] = None
    confidence_pct: Optional[int] = None
    zone_tier: Optional[str] = None
    message: Optional[str] = None
    weather_source: Optional[str] = None
    data_points: int = 0
    source_mix: Dict[str, int] = {"real": 0, "simulated": 0}

class ZonesWrapper(BaseModel):
    location_source: str
    resolved_lat: float
    resolved_lon: float
    zones: List[ZoneResponse]

class RouteWrapper(BaseModel):
    location_source: str
    resolved_lat: float
    resolved_lon: float
    route: Dict

class PredictRequest(BaseModel):
    sst: float
    chlorophyll: float
    salinity: float = 33.0
    wind_speed: float = 12.0
    wave_height: float = 1.0
    month: int = 1
    ssh_anomaly: float = 0.0


class RouteRequest(BaseModel):
    """POST /api/zones/route — just supply your position."""
    # When omitted, the backend falls back to the authenticated user's selected port.
    lat: Optional[float] = None
    lon: Optional[float] = None


# ─── Endpoints ───────────────────────────────────────────────────────────────

@router.get("", response_model=ZonesWrapper)
async def get_zones(
    min_confidence: float = Query(0.0, ge=0.0, le=100.0),
    status: Optional[str] = Query(None, description="Filter by status (active, unsafe, caution)"),
    lat: Optional[float] = Query(None, description="GPS Override: Latitude"),
    lon: Optional[float] = Query(None, description="GPS Override: Longitude"),
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Get all fishing zones. Backend decides final location (GPS > Port).
    """
    source = "gps" if (lat is not None and lon is not None) else "port"
    r_lat, r_lon = lat, lon

    if source == "port":
        # Resolve from user profile
        result = await db.execute(select(User).where(User.id == current_user["user_id"]))
        user = result.scalar_one_or_none()
        if user:
            r_lat, r_lon = user.port_lat, user.port_lon
        else:
            r_lat, r_lon = DEFAULT_PORT["lat"], DEFAULT_PORT["lon"]

    zones = await get_all_zones(
        db=db,
        user_id=current_user["user_id"],
        min_confidence=min_confidence,
        status_filter=status,
    )
    
    # Calculate distance for response based on resolved position
    for z in zones:
        z["distance_km"] = round(haversine_km(r_lat, r_lon, z["lat"], z["lon"]), 1)

    return {
        "location_source": source,
        "resolved_lat": r_lat,
        "resolved_lon": r_lon,
        "zones": [ZoneResponse(**z) for z in zones]
    }


@router.get("/nearest")
async def get_nearest(
    lat: float = Query(..., description="User latitude"),
    lon: float = Query(..., description="User longitude"),
    limit: int = Query(3, ge=1, le=10),
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get N nearest zones sorted by distance + confidence."""
    zones = await get_nearest_zones(
        lat=lat,
        lon=lon,
        db=db,
        limit=limit,
        user_id=current_user.get("user_id"),
    )
    return zones


@router.post("/predict")
async def trigger_prediction(
    request: PredictRequest,
    current_user=Depends(get_current_user),
):
    """
    Run ML prediction on custom oceanographic parameters.
    Returns confidence, species, depth recommendation, and validity window.
    """
    result = await run_prediction(
        sst=request.sst,
        chlorophyll=request.chlorophyll,
        salinity=request.salinity,
        wind_speed=request.wind_speed,
        wave_height=request.wave_height,
        month=request.month,
        ssh_anomaly=request.ssh_anomaly,
    )
    return {
        "status": "predicted",
        "confidence": result["confidence"],
        "confidence_pct": result["confidence_pct"],
        "primary_species": result["primary_species"],
        "species_probabilities": result["species_probabilities"],
        "recommended_depth": result["recommended_depth"],
        "zone_tier": result["zone_tier"],
        "valid_hours": result["valid_hours"],
        "message": TRUST_MESSAGE,
    }


@router.post("/route")
async def optimize_route_endpoint(
    request: RouteRequest,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    POST /api/zones/route

    Compute the optimal multi-zone fishing route from a vessel position.
    Auto-fetches all live zones — no zone_ids required.

    Body: { "lat": 8.7642, "lon": 78.1348 }

    Pipeline:
      1. Fetch all zones (CSV → Weather → ML).
      2. Safety filter: wave_height ≤ 2.5 m AND wind_speed ≤ 25 kts.
      3. Score zone: 0.40*confidence + 0.25*(1/(1+dist)) + 0.20*validity - 0.15*weather_penalty.
      4. Select top-5.
      5. Nearest-neighbour sequencing from vessel position.
      6. ETA at 8 kts, fuel at 4.5 L/hr.
    """
    import time
    t0 = time.perf_counter()

    # STEP 3 — resolve vessel position:
    # - If GPS lat/lon are provided => use them
    # - Otherwise => fall back to the authenticated user's selected harbor
    if request.lat is not None and request.lon is not None:
        user_lat = request.lat
        user_lon = request.lon
        location_source = "gps"
    else:
        location_source = "port"
        result = await db.execute(select(User).where(User.id == current_user["user_id"]))
        user = result.scalar_one_or_none()
        if user:
            user_lat = user.port_lat
            user_lon = user.port_lon
        else:
            user_lat = DEFAULT_PORT["lat"]
            user_lon = DEFAULT_PORT["lon"]

    # Fetch all live zones enriched with weather + ML data
    raw_zones = await get_all_zones(
        user_id=current_user.get("user_id"),
        min_confidence=0.0,
        status_filter=None,
    )

    # Convert ZoneResponse dicts to plain dicts for optimizer
    zone_dicts = [dict(z) for z in raw_zones]

    result = optimize_route(user_lat, user_lon, zone_dicts)

    elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
    result["computation_ms"] = elapsed_ms
    result["user_position"] = {"lat": user_lat, "lon": user_lon}
    result["location_source"] = location_source
    result["resolved_lat"] = user_lat
    result["resolved_lon"] = user_lon

    if result.get("error"):
        return result

    logger.info(
        "Route optimized: %d zones, %.1f km, %.2f hrs, %.1f L fuel [%s ms]",
        result.get("zones_count", 0),
        result.get("total_distance_km", 0),
        result.get("total_time_hours", 0),
        result.get("total_fuel_liters", 0),
        elapsed_ms,
    )
    return result


# ── Wildcard routes go LAST so fixed paths are matched first ─────────────────

@router.get("/{zone_id}", response_model=ZoneResponse)
async def get_zone_by_zone_id(
    zone_id: str,
    current_user=Depends(get_current_user),
):
    """Get full detail for a specific zone, enriched with ML output."""
    zone = await get_zone_detail(zone_id)
    if not zone:
        raise HTTPException(status_code=404, detail=f"Zone {zone_id} not found")
    return ZoneResponse(**zone)



@router.get("/{zone_id}/forecast")
async def get_zone_forecast(
    zone_id: str,
    hours: int = Query(24, ge=6, le=72),
    current_user=Depends(get_current_user),
):
    """
    Get temporal forecast for zone validity (Lagrangian drift).
    Confidence decays over time as fish schools move.
    """
    zone = await get_zone_detail(zone_id)
    if not zone:
        raise HTTPException(status_code=404, detail=f"Zone {zone_id} not found")

    # Simulate temporal drift using current wind data
    wind_factor = zone.get("wind_speed", 12.0) / 100.0
    u_knots = 0.8 + wind_factor * 5   # eastward current (wind-correlated)
    v_knots = 0.3 + wind_factor * 2   # northward current

    steps = hours // 3
    forecast = []
    lat, lon = zone["lat"], zone["lon"]
    conf = zone["confidence"]

    for step in range(steps + 1):
        h = step * 3
        lat += v_knots * 3 / 60
        lon += u_knots * 3 / 60
        conf_decay = conf * (1 - (h / 100))

        forecast.append({
            "hours_ahead": h,
            "lat": round(lat, 4),
            "lon": round(lon, 4),
            "confidence": round(max(conf_decay, 0.4), 2),
            "drift_km": round(haversine_km(zone["lat"], zone["lon"], lat, lon), 1),
        })

    return {
        "zone_id": zone_id,
        "base_location": {"lat": zone["lat"], "lon": zone["lon"]},
        "current_vector": {"u_knots": round(u_knots, 2), "v_knots": round(v_knots, 2)},
        "forecast": forecast,
        "message": TRUST_MESSAGE,
    }
