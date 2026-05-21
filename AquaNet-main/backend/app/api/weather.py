"""
AquaNet AI — Weather API
Connecting frontend to real-world Open-Meteo data via weather_service.
"""

import math
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Dict
from fastapi import APIRouter, Depends, Query
import logging

from app.core.security import get_current_user
from app.services.weather_service import fetch_marine_weather, fetch_weather_for_zones

router = APIRouter()
logger = logging.getLogger("aquanet.weather_api")

def _ts(offset_minutes: int = 0) -> str:
    dt = datetime.now(timezone.utc) - timedelta(minutes=offset_minutes)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")

def _future_ts(offset_hours: float) -> str:
    dt = datetime.now(timezone.utc) + timedelta(hours=offset_hours)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")

@router.get("/current")
async def get_current_weather(
    lat: float = Query(9.0, description="Latitude"),
    lon: float = Query(78.5, description="Longitude"),
    current_user: dict = Depends(get_current_user)
):
    """
    Get real-time marine & atmospheric status for a specific coordinate.
    Bridges backend weather_service to the frontend.
    """
    try:
        data = await fetch_marine_weather(lat, lon)
        return {
            "lat": lat,
            "lon": lon,
            "timestamp": _ts(0),
            "wind_speed": data["wind_speed"],
            "wave_height": data["wave_height"],
            "temperature": data["temperature"],
            "status": data["status"],
            "source": data["source"],
            "message": "Real-time sync active",
        }
    except Exception as e:
        logger.error(f"Weather API error: {e}")
        # Return last-ditch fallback instead of 500
        return {
            "lat": lat,
            "lon": lon,
            "timestamp": _ts(0),
            "wind_speed": 12.0,
            "wave_height": 1.2,
            "temperature": 28.5,
            "status": "safe",
            "source": "fallback_error",
            "error": str(e),
        }

@router.get("/forecast")
async def get_forecast(
    lat: float = Query(9.0),
    lon: float = Query(78.5),
    current_user: dict = Depends(get_current_user)
):
    """
    Temporary forecast bridge. 
    Ideally this would call a real forecast service, but for now we provide
    simulated drift based on current real-time data.
    """
    base = await fetch_marine_weather(lat, lon)
    
    hourly = []
    for h in range(24):
        # Add slight variation over time
        drift = math.sin(h / 4.0) * 2.0
        hourly.append({
            "timestamp": _future_ts(h),
            "wind_speed": round(max(0, base["wind_speed"] + drift), 1),
            "wave_height": round(max(0.1, base["wave_height"] + drift * 0.1), 2),
            "temp_c": round(base["temperature"] + drift * 0.5, 1),
            "status": base["status"] if abs(drift) < 3 else ("caution" if drift > 0 else "safe"),
        })

    return {
        "lat": lat,
        "lon": lon,
        "generated_at": _ts(0),
        "current": base,
        "hourly": hourly,
        "source": base["source"],
    }

@router.get("/alerts")
async def get_weather_alerts(current_user: dict = Depends(get_current_user)):
    """IMD Alerts — Static mock remains for now."""
    return {
        "active_count": 0,
        "alerts": [],
        "all_clear": True,
        "source": "IMD / INCOIS Mock",
    }
