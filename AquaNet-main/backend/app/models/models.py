"""
AquaNet AI — Database Models
SQLAlchemy ORM models for all entities.
"""

from sqlalchemy import (
    Column, String, Float, Integer, Boolean, DateTime,
    ForeignKey, Text, JSON, Enum as SAEnum
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base
import uuid
import enum


def gen_uuid():
    return str(uuid.uuid4())


# ─── Enums ────────────────────────────────────────────────────────────────────
class UserRole(str, enum.Enum):
    FISHERMAN = "fisherman"
    OFFICER = "officer"
    ADMIN = "admin"


class ZoneStatus(str, enum.Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    UNSAFE = "unsafe"
    CAUTION = "caution"


class AlertSeverity(str, enum.Enum):
    CRITICAL = "critical"
    WARNING = "warning"
    INFO = "info"


class TripOutcome(str, enum.Enum):
    EXCELLENT = "excellent"
    GOOD = "good"
    AVERAGE = "average"
    POOR = "poor"


# ─── Models ───────────────────────────────────────────────────────────────────
class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=gen_uuid)
    phone = Column(String(15), unique=True, nullable=False, index=True)
    username = Column(String(50), unique=True, nullable=True)
    full_name = Column(String(100), nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(SAEnum(UserRole), default=UserRole.FISHERMAN, nullable=False)
    port_name = Column(String(100), default="Tuticorin Harbor")
    vessel_reg = Column(String(50), nullable=True)
    port_lat = Column(Float, default=8.7642) # Default Tuticorin
    port_lon = Column(Float, default=78.1348)
    language = Column(String(5), default="en")
    is_active = Column(Boolean, default=True)
    is_verified = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    trips = relationship("TripLog", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Alert", back_populates="user", cascade="all, delete-orphan")


class FishingZone(Base):
    __tablename__ = "fishing_zones"

    id = Column(String(10), primary_key=True)  # Z001..Z099
    name = Column(String(100), nullable=False)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    radius_km = Column(Float, default=15.0)
    status = Column(SAEnum(ZoneStatus), default=ZoneStatus.ACTIVE)
    depth_min_m = Column(Integer, nullable=True)
    depth_max_m = Column(Integer, nullable=True)
    description = Column(Text, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    predictions = relationship("ZonePrediction", back_populates="zone", cascade="all, delete-orphan")
    trip_logs = relationship("TripLog", back_populates="zone")


class ZonePrediction(Base):
    __tablename__ = "zone_predictions"

    id = Column(String, primary_key=True, default=gen_uuid)
    zone_id = Column(String(10), ForeignKey("fishing_zones.id"), nullable=False, index=True)
    predicted_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    valid_until = Column(DateTime(timezone=True), nullable=True)

    # Input features
    sst = Column(Float, comment="Sea Surface Temperature °C")
    chlorophyll = Column(Float, comment="Chlorophyll-a mg/m³")
    salinity = Column(Float, comment="Salinity PSU")
    wind_speed = Column(Float, comment="Wind speed m/s")
    wave_height = Column(Float, comment="Wave height meters")
    ssh_anomaly = Column(Float, comment="Sea surface height anomaly meters")
    mixed_layer_depth = Column(Float, comment="Mixed layer depth meters")

    # ML outputs
    confidence = Column(Float, nullable=False, comment="0.0 - 1.0")
    primary_species = Column(String(80), nullable=True)
    species_probabilities = Column(JSON, nullable=True)
    recommended_depth_min = Column(Integer, nullable=True)
    recommended_depth_max = Column(Integer, nullable=True)
    model_version = Column(String(20), default="1.0.0")

    zone = relationship("FishingZone", back_populates="predictions")


class SatellitePass(Base):
    __tablename__ = "satellite_passes"

    id = Column(String, primary_key=True, default=gen_uuid)
    satellite_name = Column(String(50), nullable=False)  # INSAT-3D, Sentinel-1, MODIS
    pass_time = Column(DateTime(timezone=True), nullable=False, index=True)
    data_type = Column(String(30), nullable=False)  # SST, CHL, SAR
    coverage_bbox = Column(JSON, nullable=True)
    data_quality_pct = Column(Float, nullable=True)
    file_path = Column(String(255), nullable=True)
    processed = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class WeatherData(Base):
    __tablename__ = "weather_data"

    id = Column(String, primary_key=True, default=gen_uuid)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    recorded_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    forecast_for = Column(DateTime(timezone=True), nullable=True)
    wind_speed_kts = Column(Float, nullable=True)
    wind_direction_deg = Column(Float, nullable=True)
    wave_height_m = Column(Float, nullable=True)
    visibility_km = Column(Float, nullable=True)
    rain_mm = Column(Float, nullable=True)
    pressure_hpa = Column(Float, nullable=True)
    source = Column(String(30), default="IMD")


class TripLog(Base):
    __tablename__ = "trip_logs"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    zone_id = Column(String(10), ForeignKey("fishing_zones.id"), nullable=True)
    route_zones = Column(JSON, nullable=True, comment="List of zone IDs visited")
    
    departure_time = Column(DateTime(timezone=True), nullable=False)
    return_time = Column(DateTime(timezone=True), nullable=False)
    duration_hours = Column(Float, nullable=False, index=True)
    
    catch_kg = Column(Float, default=0.0)
    fuel_used_liters = Column(Float, default=0.0)
    revenue_rs = Column(Float, default=0.0)
    
    ai_used = Column(Boolean, default=True, index=True)
    is_simulated = Column(Boolean, default=False, index=True)
    
    # Adaptive Feedback Loop Signals
    success = Column(Boolean, default=False, index=True, comment="True if catch_kg > 50")
    feedback_timestamp = Column(DateTime(timezone=True), nullable=True)

    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="trips")
    zone = relationship("FishingZone", back_populates="trip_logs")


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)  # null = broadcast
    severity = Column(SAEnum(AlertSeverity), nullable=False)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    zone_id = Column(String(10), nullable=True)
    source = Column(String(50), default="System")
    is_active = Column(Boolean, default=True)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="notifications")
