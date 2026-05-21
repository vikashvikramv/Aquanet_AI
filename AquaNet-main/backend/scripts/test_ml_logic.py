import asyncio
import unittest
import sys
import os

# Add parent dir to path to import app
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.ml.predictor import FishingZonePredictor

class TestMLLogic(unittest.TestCase):

    def setUp(self):
        self.predictor = FishingZonePredictor()

    def test_optimal_conditions_high_confidence(self):
        """High confidence for Sardine optima (27.5C, 3.5 chl) in Jan."""
        # Note: We use the heuristic mode if sklearn isn't available, 
        # both should respect the optima.
        res = self.predictor.predict(
            sst=27.5, chlorophyll=3.5, salinity=32.5,
            wind_speed=10.0, wave_height=0.8,
            month=1, weather_status="active"
        )
        
        print(f"Optimal Condition Result: {res['confidence']}")
        self.assertGreaterEqual(res["confidence"], 0.6, "Optimal conditions should yield high confidence")
        self.assertEqual(res["primary_species"], "Indian Oil Sardine")

    def test_safety_interlock_dangerous(self):
        """Dangerous weather must force low confidence regardless of ocean data."""
        res = self.predictor.predict(
            sst=27.5, chlorophyll=3.5, salinity=32.5,
            wind_speed=35.0, wave_height=4.0,
            month=1, weather_status="dangerous"
        )
        
        self.assertEqual(res["confidence"], 0.05)
        self.assertEqual(res["zone_tier"], "LOW")
        self.assertIn("DANGEROUS", res.get("status_message", ""))

    def test_safety_interlock_caution(self):
        """Caution weather should penalize confidence."""
        res_active = self.predictor.predict(
            sst=27.5, chlorophyll=3.5, salinity=32.5,
            wind_speed=10.0, wave_height=0.8,
            month=1, weather_status="active"
        )
        
        res_caution = self.predictor.predict(
            sst=27.5, chlorophyll=3.5, salinity=32.5,
            wind_speed=22.0, wave_height=2.2,
            month=1, weather_status="caution"
        )
        
        self.assertLess(res_caution["confidence"], res_active["confidence"])
        self.assertEqual(res_caution["zone_tier"], "MEDIUM" if res_caution["confidence"] >= 0.45 else "LOW")

if __name__ == "__main__":
    unittest.main()
