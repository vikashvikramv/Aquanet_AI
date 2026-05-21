import asyncio
import unittest
from unittest.mock import AsyncMock, patch, MagicMock
from datetime import datetime, timezone, timedelta
import sys
import os

# Add parent dir to path to import app
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.api.satellite import get_sst, get_chlorophyll, get_sar, _deterministic_noise

class TestSatelliteLogic(unittest.IsolatedAsyncioTestCase):

    async def asyncSetUp(self):
        # We need a mock user for the Depends(get_current_user)
        self.mock_user = {"username": "testuser"}

    @patch("app.api.satellite.httpx.AsyncClient")
    async def test_sst_range_and_determinism(self, mock_httpx):
        """Verify SST ranges and spatial determinism."""
        # Mock Open-Meteo anchor
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {"current": {"temperature_2m": 29.0}}
        
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_resp
        mock_httpx.return_value.__aenter__.return_value = mock_client

        # Call 1
        result1 = await get_sst(self.mock_user)
        grid1 = result1["grid"]
        
        # 1. Check Ranges [25.5, 31.5]
        for entry in grid1:
            val = entry["value"]
            self.assertGreaterEqual(val, 25.5, f"SST {val} below minimum")
            self.assertLessEqual(val, 31.5, f"SST {val} above maximum")

        # 2. Check Determinism (Call 2 should be identical in the same minute)
        result2 = await get_sst(self.mock_user)
        self.assertEqual(result1["grid"], result2["grid"], "SST grids are not deterministic")

    async def test_chlorophyll_range(self):
        """Verify Chlorophyll ranges [0.12, 4.8]."""
        result = await get_chlorophyll(self.mock_user)
        grid = result["grid"]
        
        for entry in grid:
            val = entry["value"]
            self.assertGreaterEqual(val, 0.12, f"CHL {val} below minimum")
            self.assertLessEqual(val, 4.8, f"CHL {val} above maximum")

    async def test_sar_dynamics(self):
        """Verify SAR slicks are generated and dynamic."""
        result = await get_sar(self.mock_user)
        self.assertIn("slick_detections", result)
        self.assertIn("vessel_detections", result)
        
        slicks = result["slick_detections"]
        self.assertGreaterEqual(len(slicks), 1)
        self.assertLessEqual(len(slicks), 4)
        
        for s in slicks:
            self.assertIn("lat", s)
            self.assertIn("lon", s)
            self.assertIn("area_sq_km", s)
            self.assertGreater(s["confidence"], 0.7)

    def test_noise_consistency(self):
        """Verify noise is consistent for same lat/lon/date."""
        lat, lon = 9.1, 79.1
        date1 = "2026-04-05"
        date2 = "2026-04-06"
        
        val1 = _deterministic_noise(lat, lon, "SST", date1)
        val2 = _deterministic_noise(lat, lon, "SST", date1)
        val3 = _deterministic_noise(lat, lon, "SST", date2)
        
        self.assertEqual(val1, val2, "Noise not deterministic for same date")
        self.assertNotEqual(val1, val3, "Noise should change with date")

if __name__ == "__main__":
    unittest.main()
