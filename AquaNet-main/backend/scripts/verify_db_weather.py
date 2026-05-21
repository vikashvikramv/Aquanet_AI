import asyncio
import logging
import sys
import os

# Add parent dir to path to import app
sys.path.append(os.path.join(os.path.dirname(__file__), ".."))

from app.core.config import settings
from app.core.database import engine, get_db
from app.services.weather_service import fetch_marine_weather, REDIS_AVAILABLE
from app.models.models import Base

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("verify")

async def test_db():
    logger.info(f"Testing DB connection to: {settings.POSTGRES_SERVER}")
    try:
        async with engine.begin() as conn:
            # Check if we can run a simple query
            await conn.run_sync(Base.metadata.create_all)
            logger.info("✅ PostgreSQL tables verified/created.")
    except Exception as e:
        logger.error(f"❌ DB connection failed: {e}")
        return False
    return True

async def test_weather():
    logger.info(f"Testing weather service (Redis available: {REDIS_AVAILABLE})")
    lat, lon = 8.7, 78.1
    try:
        # First call (should hit API)
        data1 = await fetch_marine_weather(lat, lon)
        logger.info(f"First call source: {data1['source']}")
        
        # Second call (should hit cache)
        data2 = await fetch_marine_weather(lat, lon)
        logger.info(f"Second call source: {data2['source']}")
        
        if data2['source'] in ['open-meteo', 'redis_cache', 'memory_cache']:
             logger.info("✅ Weather service functional.")
        else:
             logger.warning(f"⚠️ Unexpected weather source: {data2['source']}")
    except Exception as e:
        logger.error(f"❌ Weather test failed: {e}")
        return False
    return True

async def main():
    db_ok = await test_db()
    weather_ok = await test_weather()
    
    if db_ok and weather_ok:
        logger.info("🚀 SYSTEM LOGICALLY REAL & READY")
    else:
        logger.error("❌ System verification failed.")

if __name__ == "__main__":
    asyncio.run(main())
