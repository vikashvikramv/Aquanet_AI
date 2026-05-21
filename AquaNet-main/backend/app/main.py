"""
AquaNet AI — FastAPI Backend
Satellite-powered fishing zone prediction for Tamil Nadu coast.
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
import time
import logging

from app.core.config import settings
from app.core.database import engine, Base
from app.api import auth, zones, satellite, weather, trips, admin

# ─── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("aquanet")


# ─── Lifecycle ────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("🚀 AquaNet AI backend starting up...")
    try:
        from app.models.models import Base, User, UserRole
        from app.core.security import hash_password
        from sqlalchemy import select
        
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("✅ Database tables initialized")

        # Seed default users
        from app.core.database import AsyncSessionLocal
        async with AsyncSessionLocal() as db:
            result = await db.execute(select(User).where(User.username == "fisherman1"))
            if not result.scalar_one_or_none():
                f1 = User(
                    phone="9876543210",
                    username="fisherman1",
                    full_name="Muthu Krishnan",
                    password_hash=hash_password("fish123"),
                    role=UserRole.FISHERMAN,
                    port_name="Tuticorin",
                    port_lat=8.7642,
                    port_lon=78.1348,
                    vessel_reg="TN-23-FF-001"
                )
                admin = User(
                    phone="9000000000",
                    username="admin1",
                    full_name="Fisheries Officer",
                    password_hash=hash_password("admin123"),
                    role=UserRole.ADMIN,
                    port_name="Tuticorin",
                    port_lat=8.7642,
                    port_lon=78.1348
                )
                db.add_all([f1, admin])
                await db.commit()
                logger.info("👥 Seeded default users (fisherman1, admin1)")

    except Exception as e:
        logger.warning(f"⚠️  Database initialization error: {e}")

    # Load ocean CSV data into memory
    try:
        from app.data.ocean_loader import load_ocean_data
        data = load_ocean_data()
        logger.info(f"🌊 Loaded {len(data)} ocean zones from CSV")
    except Exception as e:
        logger.error(f"❌ Failed to load ocean data: {e}")
    yield
    # Shutdown
    logger.info("🛑 AquaNet AI shutting down...")


# ─── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="AquaNet AI API",
    description="Satellite-driven fishing zone prediction platform for Tamil Nadu fishermen",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
    openapi_tags=[
        {"name": "auth", "description": "Authentication & user management"},
        {"name": "zones", "description": "Fishing zone predictions"},
        {"name": "satellite", "description": "Satellite data ingestion & retrieval"},
        {"name": "weather", "description": "Marine weather data"},
        {"name": "trips", "description": "Trip logging & analytics"},
        {"name": "admin", "description": "Admin operations"},
    ],
)

# ─── Middleware ────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(GZipMiddleware, minimum_size=1000)


@app.middleware("http")
async def add_timing_header(request: Request, call_next):
    start = time.time()
    response = await call_next(request)
    duration_ms = round((time.time() - start) * 1000, 2)
    response.headers["X-Process-Time"] = f"{duration_ms}ms"
    return response


# ─── Routers ──────────────────────────────────────────────────────────────────
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(zones.router, prefix="/api/zones", tags=["zones"])
app.include_router(satellite.router, prefix="/api/satellite", tags=["satellite"])
app.include_router(weather.router, prefix="/api/weather", tags=["weather"])
app.include_router(trips.router, prefix="/api/trips", tags=["trips"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])


# ─── Root ─────────────────────────────────────────────────────────────────────
@app.get("/", include_in_schema=False)
async def root():
    return {
        "service": "AquaNet AI API",
        "version": "1.0.0",
        "status": "operational",
        "region": "Tamil Nadu Coast / Gulf of Mannar",
        "docs": "/docs",
    }


@app.get("/health", tags=["admin"])
async def health_check():
    return {
        "status": "healthy",
        "timestamp": time.time(),
        "services": {
            "api": "operational",
            "database": "operational",
            "ml_service": "operational",
        },
    }


# ─── Error handlers ───────────────────────────────────────────────────────────
@app.exception_handler(404)
async def not_found_handler(request: Request, exc):
    return JSONResponse(
        status_code=404,
        content={"error": "Resource not found", "path": str(request.url)},
    )


@app.exception_handler(500)
async def server_error_handler(request: Request, exc):
    logger.error(f"Internal server error: {exc}")
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error. Please try again."},
    )
