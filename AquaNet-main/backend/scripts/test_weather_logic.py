import asyncio
import unittest
from unittest.mock import patch, MagicMock
from datetime import datetime, timezone

import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.services.weather_service import fetch_marine_weather

class MockResponse:
    def __init__(self, json_data):
        self._json_data = json_data
    def json(self):
        return self._json_data
    def raise_for_status(self):
        pass

class MockClient:
    def __init__(self, m_json, f_json, fail=False):
        self.m_json = m_json
        self.f_json = f_json
        self.fail = fail

    async def get(self, url, params=None):
        if self.fail:
            raise Exception("API Connection Failed")
        if "marine" in url:
            return MockResponse(self.m_json)
        return MockResponse(self.f_json)

    async def __aenter__(self): return self
    async def __aexit__(self, *args): pass

class TestWeatherLogic(unittest.IsolatedAsyncioTestCase):

    async def asyncSetUp(self):
        self.lat, self.lon = 8.76, 78.13

    @patch("app.services.weather_service.httpx.AsyncClient")
    @patch("app.services.weather_service._redis_client")
    @patch("app.services.weather_service.REDIS_AVAILABLE", True)
    async def test_case_1_calm(self, mock_redis, mock_httpx):
        """Case 1: Wind < 15 km/h -> safe"""
        m_json = {"current": {"wave_height": 0.5}}
        f_json = {
            "current": {"wind_speed_10m": 8.0, "temperature_2m": 28.0},
            "current_units": {"wind_speed_10m": "km/h"}
        }
        mock_httpx.return_value = MockClient(m_json, f_json)

        result = await fetch_marine_weather(self.lat, self.lon)
        self.assertEqual(result["status"], "safe")
        self.assertEqual(result["wind_speed"], 8.0)
        self.assertEqual(result["source"], "live")
        self.assertIn("advisory", result)

    @patch("app.services.weather_service.httpx.AsyncClient")
    @patch("app.services.weather_service._redis_client")
    @patch("app.services.weather_service.REDIS_AVAILABLE", True)
    async def test_case_2_moderate(self, mock_redis, mock_httpx):
        """Case 2: Wind 20 km/h -> caution"""
        m_json = {"current": {"wave_height": 1.5}}
        f_json = {
            "current": {"wind_speed_10m": 20.0, "temperature_2m": 27.0},
            "current_units": {"wind_speed_10m": "km/h"}
        }
        mock_httpx.return_value = MockClient(m_json, f_json)

        result = await fetch_marine_weather(self.lat, self.lon)
        self.assertEqual(result["status"], "caution")
        self.assertEqual(result["wind_speed"], 20.0)

    @patch("app.services.weather_service.httpx.AsyncClient")
    @patch("app.services.weather_service._redis_client")
    @patch("app.services.weather_service.REDIS_AVAILABLE", True)
    async def test_case_3_rough(self, mock_redis, mock_httpx):
        """Case 3: Wind 35 km/h -> dangerous"""
        m_json = {"current": {"wave_height": 2.8}}
        f_json = {
            "current": {"wind_speed_10m": 35.0, "temperature_2m": 26.0},
            "current_units": {"wind_speed_10m": "km/h"}
        }
        mock_httpx.return_value = MockClient(m_json, f_json)

        result = await fetch_marine_weather(self.lat, self.lon)
        self.assertEqual(result["status"], "dangerous")
        self.assertEqual(result["wind_speed"], 35.0)

    @patch("app.services.weather_service.httpx.AsyncClient")
    @patch("app.services.weather_service._redis_client")
    @patch("app.services.weather_service.REDIS_AVAILABLE", True)
    async def test_unit_conversion(self, mock_redis, mock_httpx):
        """Test: API returns m/s instead of km/h"""
        m_json = {"current": {"wave_height": 1.0}}
        # 10 m/s = 36 km/h -> dangerous
        f_json = {
            "current": {"wind_speed_10m": 10.0, "temperature_2m": 25.0},
            "current_units": {"wind_speed_10m": "m/s"}
        }
        mock_httpx.return_value = MockClient(m_json, f_json)

        result = await fetch_marine_weather(self.lat, self.lon)
        self.assertEqual(result["wind_speed"], 36.0)
        self.assertEqual(result["status"], "dangerous")

    @patch("app.services.weather_service.httpx.AsyncClient")
    @patch("app.services.weather_service._redis_client")
    @patch("app.services.weather_service.REDIS_AVAILABLE", True)
    async def test_failure_handling(self, mock_redis, mock_httpx):
        """Test: Both API and Redis fail"""
        mock_httpx.return_value = MockClient({}, {}, fail=True)
        mock_redis.get.return_value = None

        result = await fetch_marine_weather(self.lat, self.lon)
        self.assertEqual(result["status"], "unknown")
        self.assertEqual(result["source"], "error")
        self.assertIn("unavailable", result["message"])

if __name__ == "__main__":
    unittest.main()
