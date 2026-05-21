import unittest
import sys
import os

# Add parent dir to path to import app
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.ml.route_optimizer import optimize_route

class TestRoutingFinal(unittest.TestCase):

    def setUp(self):
        # Port coordinates (from settings.PORT_LAT, settings.PORT_LON defaults)
        self.p_lat, self.p_lon = 9.2, 79.2
        
    def test_tuna_vs_sardine_economics(self):
        """Tuna (600) should outrank Sardine (150) even if Tuna is slightly further."""
        # Zone 1: Sardine, 5km away, 90% confidence
        # Zone 2: Tuna, 10km away, 80% confidence
        zones = [
            {
                "id": "Z_SARDINE", "name": "Sardine Spot",
                "lat": 9.24, "lon": 79.2, # ~4.4km
                "confidence": 0.9, "primary_species": "Indian Oil Sardine",
                "wave_height": 0.5, "valid_hours": 12, "status": "active"
            },
            {
                "id": "Z_TUNA", "name": "Tuna Spot",
                "lat": 9.201, "lon": 79.2, # ~0.1km
                "confidence": 0.9, "primary_species": "Yellowfin Tuna",
                "wave_height": 0.5, "valid_hours": 12, "status": "active"
            }
        ]
        
        res = optimize_route(self.p_lat, self.p_lon, zones)
        primary = res["primary_zone"]
        
        self.assertEqual(primary["zone_id"], "Z_TUNA", "Tuna should provide higher economic value")
        self.assertIn("High yield Yellowfin Tuna", primary["recommendation"])

    def test_fuel_moat_rejection(self):
        """A very distant zone should have a negative economic score."""
        # Zone: 80km away. Fuel cost = 80 * 1 * 95 = 7600 INR.
        # Max Expected Value (Tuna 100%) = 600 INR.
        # Score will be ~ -7000.
        zones = [
            {
                "id": "Z_FAR", "name": "Deep Ocean",
                "lat": 10.0, "lon": 79.2, # ~88km
                "confidence": 0.95, "primary_species": "Yellowfin Tuna",
                "wave_height": 0.5, "valid_hours": 24, "status": "active"
            }
        ]
        
        res = optimize_route(self.p_lat, self.p_lon, zones)
        primary = res["primary_zone"]
        self.assertLess(primary["economic_score"], 0)
        self.assertIn("Low profit", primary["recommendation"])

    def test_safety_window_rejection(self):
        """Zone should be rejected if return trip time > valid_hours."""
        # Vessel Speed ~ 14.8 km/h
        # Distance 20km -> Travel Time 1.35h -> Total Trip 2.7h
        # If valid_hours = 1, it should be rejected.
        zones = [
            {
                "id": "Z_SHORT_WINDOW", "name": "Storm Coming",
                "lat": 9.38, "lon": 79.2, # ~20km
                "confidence": 0.9, "primary_species": "Indian Oil Sardine",
                "wave_height": 1.0, "valid_hours": 1.0, "status": "active"
            },
            {
                "id": "Z_SAFE", "name": "Safe Spot",
                "lat": 9.21, "lon": 79.2, # ~1km
                "confidence": 0.5, "primary_species": "Indian Oil Sardine",
                "wave_height": 0.5, "valid_hours": 12, "status": "active"
            }
        ]
        
        res = optimize_route(self.p_lat, self.p_lon, zones)
        
        # The storm spot should be missing from primary and fallbacks
        all_ids = [res["primary_zone"]["zone_id"]] + [z["zone_id"] for z in res["fallback_zones"]]
        self.assertNotIn("Z_SHORT_WINDOW", all_ids)
        self.assertIn("Z_SAFE", all_ids)

    def test_dangerous_status_rejection(self):
        """Explicitly marked 'dangerous' zones must be excluded."""
        zones = [
            {
                "id": "Z_DANGER", "name": "Storm Center",
                "lat": 9.21, "lon": 79.2,
                "confidence": 0.9, "primary_species": "Yellowfin Tuna",
                "wave_height": 4.5, "valid_hours": 12, "status": "dangerous"
            }
        ]
        res = optimize_route(self.p_lat, self.p_lon, zones)
        self.assertEqual(res["status"], "warning")
        self.assertIsNone(res["primary_zone"])

if __name__ == "__main__":
    unittest.main()
