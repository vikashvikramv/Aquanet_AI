import math
import time
import logging
from typing import List, Tuple, Dict, Any, Optional

logger = logging.getLogger(__name__)

# --- Physical & Economic Constants ---
VESSEL_SPEED_KNOTS: float = 8.0          # Average fishing boat speed
KM_PER_NAUTICAL_MILE: float = 1.852
VESSEL_SPEED_KMH: float = VESSEL_SPEED_KNOTS * KM_PER_NAUTICAL_MILE

FUEL_RATE_L_KM: float = 1.0              # Liters per km (Average across South Indian boats)
FUEL_PRICE_INR: float = 95.0             # ₹/L (Current regional price)

# Species Market Price (₹ per kg) — Used for Expected Value calculation
MARKET_PRICES = {
    'Yellowfin Tuna': 600.0,
    'Banana Prawn': 400.0,
    'Indian Oil Sardine': 150.0,
    'Indian Mackerel': 200.0,
    'Indian Anchovy': 180.0,
    'None': 0.0
}

def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculates Great-Circle distance between two coordinates."""
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dlamb = math.radians(lon2 - lon1)
    dphi = math.radians(lat2 - lat1)
    a = (math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlamb / 2) ** 2)
    return R * 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))

def calculate_economic_score(zone: Dict[str, Any], user_lat: float, user_lon: float) -> Tuple[float, str]:
    """
    Economic Scoring Model:
    Score = (Expected_Revenue_per_KG) - (Total_Fuel_Cost_for_Trip) - (Risk_Penalty)
    This creates a 'Distance Moat' where trips beyond 5-15km are increasingly 
    unprofitable unless catch value is extremely high.
    """
    # 1. Expected Value (₹ per KG)
    prob = float(zone.get("confidence") or (zone.get("confidence_pct", 0) / 100.0))
    species = zone.get("primary_species", "None")
    price = MARKET_PRICES.get(species, 150.0)
    expected_value = prob * price
    
    # 2. Fuel Cost (₹ Total)
    dist = haversine_km(user_lat, user_lon, float(zone["lat"]), float(zone["lon"]))
    fuel_cost = dist * FUEL_RATE_L_KM * FUEL_PRICE_INR
    
    # 3. Risk Penalty (₹)
    wave = float(zone.get("wave_height") or 1.0)
    risk_penalty = min((wave ** 2) * 20.0, 500.0) 
    
    # 4. Final Score
    score = expected_value - fuel_cost - risk_penalty
    
    # --- Generate Reasoning ---
    if expected_value > (fuel_cost * 2):
        reason = f"High yield {species} offset travel cost."
    elif score > 100 and dist < 10:
        reason = "Fuel efficient: High probability near port."
    elif score > 0:
        reason = "Moderate yield: Best available safety/profit ratio."
    else:
        reason = "Low profit: Suggest waiting for better weather."
        
    return round(score, 2), reason

def filter_by_safety_window(zone: Dict[str, Any], user_lat: float, user_lon: float) -> bool:
    """
    Return Trip Logic:
    Reject if Total Trip Time (2x travel) exceeds the Weather Window (valid_hours).
    """
    dist = haversine_km(user_lat, user_lon, float(zone["lat"]), float(zone["lon"]))
    travel_time = dist / VESSEL_SPEED_KMH
    total_trip_h = travel_time * 2.0
    
    valid_h = float(zone.get("valid_hours") or 12.0)
    
    # Skip if return trip is impossible before weather turns
    if total_trip_h > valid_h:
        logger.warning(f"Zone {zone.get('id')} rejected: Safety window too small ({total_trip_h:.1f}h > {valid_h:.1f}h)")
        return False
    
    # Skip if dangerous weather explicitly marked
    if zone.get("status") == "dangerous":
        return False
        
    return True

def optimize_route(user_lat: float, user_lon: float, zones: List[Dict[str, Any]], top_n: int = 5) -> Dict[str, Any]:
    """Production Route Optimizer — Financial & Safety Prioritization."""
    start = time.time()
    
    # 1. Filter by Safety Window & Status
    qualified_zones = [z for z in zones if filter_by_safety_window(z, user_lat, user_lon)]
    
    if not qualified_zones:
        return {
            "status": "warning", 
            "message": "No safe fishing windows available. Suggest staying at port.",
            "primary_zone": None,
            "fallback_zones": []
        }

    # 2. Rank by Economic Score
    scored = []
    for z in qualified_zones:
        score, reason = calculate_economic_score(z, user_lat, user_lon)
        # Add metadata for response
        dist = haversine_km(user_lat, user_lon, float(z["lat"]), float(z["lon"]))
        z_extended = {
            **z, 
            "_score": score, 
            "_reason": reason, 
            "_dist": round(dist, 1),
            "_fuel_est": round(dist * FUEL_RATE_L_KM, 1)
        }
        scored.append(z_extended)
        
    # Sort descending by economic score
    scored.sort(key=lambda x: x["_score"], reverse=True)
    
    # 3. Format Output
    best_zones = scored[:top_n]
    
    def _format_waypoint(z):
        return {
            "zone_id": z.get("id"),
            "name": z.get("name"),
            "lat": z.get("lat"),
            "lon": z.get("lon"),
            "species": z.get("primary_species"),
            "confidence_pct": z.get("confidence_pct"),
            "economic_score": z["_score"],
            "recommendation": z["_reason"],
            "distance_km": z["_dist"],
            "fuel_liters": z["_fuel_est"],
            "eta_hours": round(z["_dist"] / VESSEL_SPEED_KMH, 1)
        }

    return {
        "status": "optimized",
        "primary_zone": _format_waypoint(best_zones[0]) if best_zones else None,
        "fallback_zones": [_format_waypoint(z) for z in best_zones[1:]],
        "vessel_stats": {
            "speed_knots": VESSEL_SPEED_KNOTS,
            "fuel_rate": FUEL_RATE_L_KM
        },
        "computation_ms": round((time.time() - start) * 1000, 2)
    }

class RouteOptimizer:
    """Legacy compatibility class."""
    def optimize(self, port: Tuple[float, float], zones: List[Dict[str, Any]]) -> Dict[str, Any]:
        return optimize_route(port[0], port[1], zones)
