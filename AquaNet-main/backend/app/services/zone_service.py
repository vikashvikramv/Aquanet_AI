"""
Zone Service — Builds production zone objects by merging:
  1. Structured ocean data (CSV)
  2. Real weather (Open-Meteo)
  3. ML predictions (FishingZonePredictor)

No random values. All data is deterministic and traceable.
"""

import hashlib
import math
import logging
from datetime import datetime
from typing import List, Dict, Optional, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.models.models import TripLog
from app.data.ocean_loader import get_ocean_data, get_zone_by_id
from app.services.weather_service import fetch_marine_weather, fetch_weather_for_zones
from app.ml.predictor import FishingZonePredictor
from app.core.config import settings

logger = logging.getLogger("aquanet.zone_svc")

# Global predictor instance (trained once at import)
_predictor = FishingZonePredictor()

# Disclaimer attached to every zone
TRUST_MESSAGE = "Prediction based on environmental conditions, not guaranteed catch"


# ─── Helpers ──────────────────────────────────────────────────────────────────

def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance between two points in km."""
    R = 6371
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (math.sin(dlat / 2) ** 2
         + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2))
         * math.sin(dlon / 2) ** 2)
    return R * 2 * math.asin(math.sqrt(a))


def _user_variation(user_id: Optional[str], zone_index: int) -> float:
    """
    Deterministic per-user variation for zone ranking.
    Ensures different users get slightly different zone ordering,
    preventing everyone from going to the same zone.
    
    Returns a value in [-0.03, +0.03] — small enough to not override
    major differences but enough to break ties.
    """
    if not user_id:
        return 0.0

    # Combine user_id + zone_index into a deterministic hash
    seed = hashlib.sha256(f"{user_id}:{zone_index}".encode()).hexdigest()
    hash_val = int(seed[:8], 16)

    # Map to range [-0.03, +0.03]
    normalized = (hash_val % 1000) / 1000.0  # 0.0 to 0.999
    return (normalized - 0.5) * 0.06


async def _get_zone_historical_stats(db: Optional[AsyncSession], zone_id: str) -> Dict[str, Any]:
    """
    Final Hardened Historical Stats (6-Step Spec).
    Smoothing: ( success_count + 2 ) / ( total_trips + 5 )
    """
    if not db:
        return {"rate": 0.4, "total_trips": 0, "source_mix": {"real": 0, "simulated": 0}}
    
    try:
        stmt = select(TripLog).where(TripLog.zone_id == zone_id).order_by(TripLog.departure_time.desc()).limit(50)
        res = await db.execute(stmt)
        trips = res.scalars().all()
        
        if not trips:
            return {"rate": 0.4, "total_trips": 0, "source_mix": {"real": 0, "simulated": 0}}
            
        real_count = len([t for t in trips if not t.is_simulated])
        sim_count = len([t for t in trips if t.is_simulated])
        raw_total = len(trips)
        success_count = len([t for t in trips if t.success])

        now = datetime.now(timezone.utc) if trips[0].departure_time.tzinfo else datetime.now()
        
        weighted_success = 0.0
        weighted_total = 0.0
        
        for t in trips:
            days_ago = max((now - t.departure_time).total_seconds() / 86400, 0)
            time_weight = math.exp(-days_ago / 30)
            credibility_weight = 0.3 if t.is_simulated else 1.0
            
            final_weight = time_weight * credibility_weight
            weighted_total += final_weight
            if t.success:
                weighted_success += final_weight
                
        # Final Smoothed Rate (Using raw counts for Laplace baseline as per Step 1 Spec)
        # But incorporating the weighted signals into the ratio.
        # specification: (success_count + 2) / (total_trips + 5)
        # We'll use the weighted counts to capture decay/simulation bias within the Laplace model.
        smoothed_rate = (weighted_success + 2) / (weighted_total + 5)
        
        return {
            "rate": float(round(smoothed_rate, 4)),
            "total_trips": raw_total,
            "source_mix": {"real": real_count, "simulated": sim_count}
        }
    except Exception as e:
        logger.warning(f"Hardened Stats Error for {zone_id}: {e}")
        return {"rate": 0.4, "total_trips": 0, "source_mix": {"real": 0, "simulated": 0}}


# ─── Zone Building ───────────────────────────────────────────────────────────

async def build_zone(
    ocean_row: Dict,
    weather: dict,
    month: int,
    db: Optional[AsyncSession] = None,
) -> Dict:
    """
    Build a single production zone by merging CSV data + weather + ML.
    Returns a fully-formed zone dict ready for API response.
    """
    # 1. Fetch Hardened historical stats
    history = await _get_zone_historical_stats(db, ocean_row["zone_id"])

    # 2. Run Final Hardened ML Prediction
    prediction = _predictor.predict(
        sst=ocean_row["sst"],
        chlorophyll=ocean_row["chlorophyll"],
        salinity=ocean_row["salinity"],
        wind_speed=weather["wind_speed"],
        wave_height=weather["wave_height"],
        month=month,
        weather_status=weather.get("status", "active"),
        historical_success_rate=history["rate"],
        total_trips=history["total_trips"]
    )

    # Add source mix to prediction result for the API
    prediction["source_mix"] = history["source_mix"]
    prediction["data_points"] = history["total_trips"]

    # 3. Compute distance from home port
    distance_km = haversine_km(
        settings.PORT_LAT, settings.PORT_LON,
        ocean_row["lat"], ocean_row["lon"],
    )

    # 4. Determine status based on weather safety
    if weather["wave_height"] > 3.0 or weather["wind_speed"] > 30:
        status = "dangerous"
    elif weather["wave_height"] > 2.0 or weather["wind_speed"] > 22:
        status = "caution"
    else:
        status = "active"

    return {
        "id": ocean_row["zone_id"],
        "name": ocean_row["name"],
        "lat": ocean_row["lat"],
        "lon": ocean_row["lon"],
        "confidence": prediction["confidence"],
        "confidence_pct": prediction["confidence_pct"],
        "primary_species": prediction["primary_species"],
        "species_probabilities": prediction["species_probabilities"],
        "recommended_depth": prediction["recommended_depth"],
        "zone_tier": prediction["zone_tier"],
        "valid_hours": prediction["valid_hours"],
        "reasons": prediction.get("reasons", []),
        "historical_adjustment_pct": prediction.get("historical_adjustment_pct", 0),
        "sst": ocean_row["sst"],
        "chlorophyll": ocean_row["chlorophyll"],
        "salinity": ocean_row["salinity"],
        "dist_shelf": ocean_row["dist_shelf"],
        "wind_speed": weather["wind_speed"],
        "wave_height": weather["wave_height"],
        "weather_source": weather.get("source", "unknown"),
        "distance_km": round(distance_km, 1),
        "depth_range": prediction["recommended_depth"],
        "status": status,
        "message": TRUST_MESSAGE,
    }


# ─── Public API ──────────────────────────────────────────────────────────────

async def get_all_zones(
    db: Optional[AsyncSession] = None,
    user_id: Optional[str] = None,
    min_confidence: float = 0.0,
    status_filter: Optional[str] = None,
) -> List[Dict]:
    """
    Build all zones from CSV + weather + ML.
    Apply per-user ranking variation to distribute fishermen.
    """
    ocean_data = get_ocean_data()
    month = datetime.now().month

    # Batch-fetch weather (deduplicates by grid cell)
    weather_map = await fetch_weather_for_zones(ocean_data)

    zones = []
    for row in ocean_data:
        weather = weather_map.get(row["zone_id"], {"wind_speed": 12.0, "wave_height": 1.2, "source": "fallback"})
        zone = await build_zone(row, weather, month, db=db)

        # Apply filters
        if zone["confidence"] < min_confidence:
            continue
        if status_filter and zone["status"] != status_filter:
            continue

        # Add user-specific ranking adjustment
        variation = _user_variation(user_id, row["index"])
        zone["_adjusted_score"] = zone["confidence"] + variation

        zones.append(zone)

    # Sort by adjusted score (descending)
    zones.sort(key=lambda z: z["_adjusted_score"], reverse=True)

    # Remove internal score from response
    for z in zones:
        z.pop("_adjusted_score", None)

    return zones


async def get_zone_detail(zone_id: str, db: Optional[AsyncSession] = None) -> Optional[Dict]:
    """Get full detail for a single zone, enriched with ML predictions."""
    ocean_row = get_zone_by_id(zone_id)
    if not ocean_row:
        return None

    month = datetime.now().month
    weather = await fetch_marine_weather(ocean_row["lat"], ocean_row["lon"])
    return await build_zone(ocean_row, weather, month, db=db)


async def get_nearest_zones(
    lat: float,
    lon: float,
    db: Optional[AsyncSession] = None,
    limit: int = 3,
    user_id: Optional[str] = None,
) -> List[Dict]:
    """Get N nearest zones to a given coordinate, sorted by distance + confidence."""
    all_zones = await get_all_zones(db=db, user_id=user_id)

    for zone in all_zones:
        zone["distance_from_you_km"] = round(
            haversine_km(lat, lon, zone["lat"], zone["lon"]), 1
        )

    # Sort by weighted score: lower distance is better, higher confidence is better
    all_zones.sort(
        key=lambda z: z["distance_from_you_km"] - (z["confidence"] * 50),
    )

    return all_zones[:limit]


async def run_prediction(
    sst: float,
    chlorophyll: float,
    salinity: float,
    wind_speed: float,
    wave_height: float,
    month: int,
    db: Optional[AsyncSession] = None,
) -> Dict:
    """Run ML prediction on arbitrary oceanographic parameters."""
    # Heuristic for generic prediction (no landing zone statistics)
    result = _predictor.predict(
        sst=sst,
        chlorophyll=chlorophyll,
        salinity=salinity,
        wind_speed=wind_speed,
        wave_height=wave_height,
        month=month,
        historical_success_rate=0.0
    )
    result["message"] = TRUST_MESSAGE
    return result
