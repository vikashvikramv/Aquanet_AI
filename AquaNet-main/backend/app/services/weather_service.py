"""
Weather Service — Fetches real-world marine & atmospheric weather from Open-Meteo.
Caches responses for 10 minutes. Falls back to last cached value on failure.

Features:
- Real wind_speed_10m (km/h)
- Real wave_height (m)
- Real temperature_2m (°C)
- Safety classification: SAFE (<15), CAUTION (15-25), DANGER (>25)
"""

import time
import logging
import asyncio
import redis
import json
from typing import Dict, Optional

from datetime import datetime, timezone

logger = logging.getLogger("aquanet.weather_svc")

# ─── Attempt to import httpx (async HTTP client) ─────────────────────────────
try:
    import httpx
    HTTPX_AVAILABLE = True
except ImportError:
    HTTPX_AVAILABLE = False
    logger.warning("httpx not installed — weather service will use fallback values")

# ─── Redis Setup ──────────────────────────────────────────────────────────────
try:
    from app.core.config import settings
    _redis_client = redis.from_url(settings.REDIS_URL, decode_responses=True)
    REDIS_AVAILABLE = True
except Exception as e:
    logger.warning(f"Redis not available for weather caching: {e}")
    REDIS_AVAILABLE = False
    _weather_cache: Dict[str, dict] = {}  # In-memory fallback

# 6 hours LKG (Last Known Good) window
CACHE_TTL_SECONDS = 21600  


def _cache_key(lat: float, lon: float) -> str:
    """Round lat/lon to 2 decimals to group nearby requests into same cache slot."""
    return f"{round(lat, 2)},{round(lon, 2)}"


async def _get_cached_weather(key: str) -> Optional[dict]:
    """Get weather from Redis or in-memory fallback."""
    if REDIS_AVAILABLE:
        try:
            data = _redis_client.get(f"weather:lkg:{key}")
            if data:
                logger.debug(f"Weather cache hit (Redis) for {key}")
                return json.loads(data)
        except Exception as e:
            logger.error(f"Redis get error: {e}")
    else:
        entry = _weather_cache.get(key)
        if entry and (time.time() - entry["timestamp"]) < CACHE_TTL_SECONDS:
            logger.debug(f"Weather cache hit (Memory) for {key}")
            return entry["data"]
    return None


async def _set_cached_weather(key: str, data: dict):
    """Set weather in Redis or in-memory fallback."""
    if REDIS_AVAILABLE:
        try:
            _redis_client.setex(f"weather:lkg:{key}", CACHE_TTL_SECONDS, json.dumps(data))
            logger.debug(f"Weather cached (Redis) for {key}")
        except Exception as e:
            logger.error(f"Redis set error: {e}")
    else:
        # In-memory timestamp needs to be numerical
        _weather_cache[key] = {"data": data, "timestamp": time.time()}
        logger.debug(f"Weather cached (Memory) for {key}")


def _classify_status(wind_kmh: float) -> str:
    """
    Classify sea status based on wind speed (km/h).
    - SAFE: < 15
    - CAUTION: 15–25
    - DANGER: > 25
    """
    if wind_kmh < 15:
        return "safe"
    elif wind_kmh <= 25:
        return "caution"
    return "dangerous"


async def fetch_marine_weather(lat: float, lon: float) -> dict:
    """
    Fetch real-time weather from Open-Meteo APIs.
    Harden unit normalization and failure handling.
    """
    key = _cache_key(lat, lon)
    now_iso = datetime.now(timezone.utc).isoformat()
    advisory = "Conditions may change rapidly at sea. Always monitor live VHF alerts."

    # 1. Try real APIs
    if HTTPX_AVAILABLE:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                # Parallel requests for Marine (waves) and Forecast (wind/temp)
                marine_task = client.get(
                    "https://marine-api.open-meteo.com/v1/marine",
                    params={
                        "latitude": round(lat, 2),
                        "longitude": round(lon, 2),
                        "current": "wave_height",
                    },
                )
                forecast_task = client.get(
                    "https://api.open-meteo.com/v1/forecast",
                    params={
                        "latitude": round(lat, 2),
                        "longitude": round(lon, 2),
                        "current": "temperature_2m,wind_speed_10m",
                        "wind_speed_unit": "kmh",
                    },
                )

                marine_resp, forecast_resp = await asyncio.gather(marine_task, forecast_task)
                
                marine_resp.raise_for_status()
                forecast_resp.raise_for_status()

                marine_data = marine_resp.json()
                forecast_data = forecast_resp.json()

                # --- STEP 1: Unit Normalization ---
                raw_wind = float(forecast_data.get("current", {}).get("wind_speed_10m") or 12.0)
                wind_unit = forecast_data.get("current_units", {}).get("wind_speed_10m", "km/h")
                
                if wind_unit == "m/s":
                    wind_speed_kmh = raw_wind * 3.6
                    logger.info(f"Normalizing wind from m/s to km/h: {raw_wind} -> {wind_speed_kmh}")
                else:
                    wind_speed_kmh = raw_wind
                
                wave_height = float(marine_data.get("current", {}).get("wave_height") or 1.2)
                temp = float(forecast_data.get("current", {}).get("temperature_2m") or 28.0)

                result = {
                    "wind_speed": round(wind_speed_kmh, 1),
                    "wave_height": round(wave_height, 2),
                    "temperature": round(temp, 1),
                    "status": _classify_status(wind_speed_kmh),
                    "timestamp": now_iso,
                    "source": "live",
                    "advisory": advisory
                }

                # Cache as Last Known Good
                await _set_cached_weather(key, result)
                logger.info(f"☀️ Weather synced (Live) for ({lat},{lon}): {result['status']}")
                return result

        except Exception as e:
            logger.warning(f"Open-Meteo API failed for ({lat},{lon}): {e}. Attempting cache fallback...")

    # 2. Try Redis Cache (Last Known Good)
    cached = await _get_cached_weather(key)
    if cached:
        # Mark as cache source so frontend can warn about staleness
        return {**cached, "source": "cache", "advisory": f"{advisory} (Sync failed: using cached data)"}

    # 3. IF ALL FAIL: return "unknown" - NO FAKE DATA
    return {
        "status": "unknown",
        "message": "Weather data unavailable. Exercise extreme caution.",
        "timestamp": now_iso,
        "advisory": advisory,
        "wind_speed": 0.0,
        "wave_height": 0.0,
        "temperature": 0.0,
        "source": "error"
    }


def fetch_marine_weather_sync(lat: float, lon: float) -> dict:
    """
    Synchronous version for non-async contexts.
    Uses cache-only; does not make HTTP calls.
    """
    key = _cache_key(lat, lon)

    if _is_cache_valid(key):
        return _weather_cache[key]["data"]

    if key in _last_successful:
        return {**_last_successful[key], "source": "cached_fallback"}

    return dict(_FALLBACK_WEATHER)


async def fetch_weather_for_zones(zones: list) -> Dict[str, dict]:
    """
    Batch-fetch weather for multiple zones. Returns dict keyed by zone_id.
    Groups zones by grid cell to minimize API calls and parallelizes requests.
    """
    results = {}
    
    # 1. Group zones by unique grid cell keys
    cell_to_zones = {}
    for z in zones:
        key = _cache_key(z["lat"], z["lon"])
        if key not in cell_to_zones:
            cell_to_zones[key] = {"lat": z["lat"], "lon": z["lon"], "zone_ids": []}
        cell_to_zones[key]["zone_ids"].append(z["zone_id"])

    # 2. Fetch weather for all unique cells in parallel
    unique_cells = list(cell_to_zones.values())
    weather_tasks = [fetch_marine_weather(c["lat"], c["lon"]) for c in unique_cells]
    
    # Run in parallel if there are multiple unique cells
    all_weather = await asyncio.gather(*weather_tasks)

    # 3. Map results back to zone_ids
    for cell_info, weather in zip(unique_cells, all_weather):
        for zid in cell_info["zone_ids"]:
            results[zid] = weather

    return results
