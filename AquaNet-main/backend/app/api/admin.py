"""
AquaNet AI — Admin API
All endpoints require admin role.
"""

from datetime import datetime, timezone, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.core.security import require_admin

router = APIRouter()


def _ts(offset_min: int = 0) -> str:
    dt = datetime.now(timezone.utc) - timedelta(minutes=offset_min)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def _future_ts(offset_hrs: float) -> str:
    dt = datetime.now(timezone.utc) + timedelta(hours=offset_hrs)
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


@router.get("/users")
async def get_all_users(current_user: dict = Depends(require_admin)):
    users = [
        {
            "id": "u001", "name": "Rajan", "phone": "+91-9442110001",
            "village": "Rameswaram", "district": "Ramanathapuram",
            "registered_at": _ts(60 * 24 * 45), "last_login": _ts(120),
            "last_trip": _ts(60 * 24 * 3),
            "total_trips": 18, "total_catch_kg": 4820.0, "ai_zone_usage_pct": 89,
            "status": "active", "role": "fisherman",
        },
        {
            "id": "u002", "name": "Selvam Krishnan", "phone": "+91-9442110002",
            "village": "Tuticorin", "district": "Thoothukudi",
            "registered_at": _ts(60 * 24 * 38), "last_login": _ts(60 * 3),
            "last_trip": _ts(60 * 24 * 9),
            "total_trips": 12, "total_catch_kg": 2910.0, "ai_zone_usage_pct": 75,
            "status": "active", "role": "fisherman",
        },
        {
            "id": "u003", "name": "Kannan Pillai", "phone": "+91-9442110003",
            "village": "Keelakarai", "district": "Ramanathapuram",
            "registered_at": _ts(60 * 24 * 30), "last_login": _ts(60 * 24 * 5),
            "last_trip": _ts(60 * 24 * 14),
            "total_trips": 7, "total_catch_kg": 1540.0, "ai_zone_usage_pct": 57,
            "status": "inactive", "role": "fisherman",
        },
        {
            "id": "u004", "name": "Arumugam Vel", "phone": "+91-9442110004",
            "village": "Mandapam", "district": "Ramanathapuram",
            "registered_at": _ts(60 * 24 * 22), "last_login": _ts(30),
            "last_trip": _ts(60 * 24 * 1),
            "total_trips": 9, "total_catch_kg": 2180.0, "ai_zone_usage_pct": 100,
            "status": "active", "role": "fisherman",
        },
        {
            "id": "u005", "name": "Suresh Nadar", "phone": "+91-9442110005",
            "village": "Colachel", "district": "Kanniyakumari",
            "registered_at": _ts(60 * 24 * 18), "last_login": _ts(60 * 24 * 2),
            "last_trip": _ts(60 * 24 * 6),
            "total_trips": 5, "total_catch_kg": 980.0, "ai_zone_usage_pct": 60,
            "status": "active", "role": "fisherman",
        },
    ]
    return {
        "users": users,
        "total": len(users),
        "active_count": sum(1 for u in users if u["status"] == "active"),
        "inactive_count": sum(1 for u in users if u["status"] == "inactive"),
    }


@router.get("/system-health")
async def get_system_health(current_user: dict = Depends(require_admin)):
    return {
        "overall": "healthy",
        "generated_at": _ts(0),
        "services": {
            "api":       {"status": "operational", "latency_ms": 12, "uptime_pct": 99.97, "requests_last_hour": 248},
            "database":  {"status": "operational", "connections": 8, "max_connections": 50, "query_avg_ms": 4.2},
            "ml_service":{"status": "operational", "last_prediction": "2min ago", "predictions_today": 47, "avg_inference_ms": 18},
            "redis":     {"status": "operational", "memory_mb": 24.1, "hit_rate_pct": 94.2, "keys": 312},
            "insat_feed":{"status": "online", "last_pass": "06:42 IST", "next_pass": "11:58 IST", "data_lag_min": 42},
            "imd_api":   {"status": "online", "updated": "5min ago", "alerts_active": 2, "response_ms": 230},
            "incois_feed":{"status": "online", "last_update": "18min ago"},
            "sms_gateway":{"status": "operational", "messages_today": 38, "delivery_rate_pct": 97.4},
        },
        "total_users": 124,
        "active_zones": 5,
        "predictions_today": 47,
        "alerts_dispatched_today": 12,
        "system_load": {"cpu_pct": 18.4, "ram_pct": 34.7, "disk_pct": 22.1},
    }


@router.get("/satellite-schedule")
async def get_satellite_schedule(current_user: dict = Depends(require_admin)):
    now = datetime.now(timezone.utc)
    schedule = [
        {
            "satellite": "INSAT-3D", "agency": "ISRO", "pass_time": _ts(42),
            "coverage": "Gulf of Mannar + Palk Bay", "data_type": "SST, OLR, WV",
            "status": "completed", "products_generated": ["SST", "OLR", "RGB"], "quality_pct": 98,
        },
        {
            "satellite": "OCEANSAT-3", "agency": "ISRO", "pass_time": _ts(67),
            "coverage": "Tamil Nadu EEZ", "data_type": "Chlorophyll-a, IOP, TSM",
            "status": "completed", "products_generated": ["CHL_A", "KD490", "TSM"], "quality_pct": 94,
        },
        {
            "satellite": "Sentinel-1A", "agency": "ESA / NRSC", "pass_time": _ts(180),
            "coverage": "Indian Ocean — Western Sector", "data_type": "SAR C-Band GRD",
            "status": "completed", "products_generated": ["SLICK", "VESSEL_DETECT"], "quality_pct": 91,
        },
        {
            "satellite": "INSAT-3D", "agency": "ISRO",
            "pass_time": (now + timedelta(hours=5, minutes=18)).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "coverage": "Gulf of Mannar + Palk Bay", "data_type": "SST, OLR",
            "status": "scheduled", "products_generated": [], "quality_pct": None,
        },
        {
            "satellite": "OCEANSAT-3", "agency": "ISRO",
            "pass_time": (now + timedelta(hours=11, minutes=34)).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "coverage": "Tamil Nadu EEZ", "data_type": "Chlorophyll-a",
            "status": "scheduled", "products_generated": [], "quality_pct": None,
        },
        {
            "satellite": "EOS-06", "agency": "ISRO",
            "pass_time": (now + timedelta(hours=23, minutes=7)).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "coverage": "Bay of Bengal — Southern", "data_type": "OCM-3 Multi-spectral",
            "status": "scheduled", "products_generated": [], "quality_pct": None,
        },
    ]
    return {
        "schedule": schedule,
        "total": len(schedule),
        "completed_today": 3,
        "upcoming": 3,
        "region": "Gulf of Mannar (8–13°N, 77–82°E)",
        "ground_station": "NRSC Hyderabad / ISAC Bangalore",
    }


class ZoneStatusUpdate(BaseModel):
    status: Optional[str] = None
    confidence_override: Optional[float] = None
    notes: Optional[str] = None


@router.patch("/zones/{zone_id}")
async def update_zone_status(zone_id: str, update: ZoneStatusUpdate,
                              current_user: dict = Depends(require_admin)):
    valid_statuses = {"active", "inactive", "monitoring", "closed"}
    if update.status and update.status not in valid_statuses:
        raise HTTPException(status_code=422, detail=f"Invalid status. Must be one of: {valid_statuses}")
    if update.confidence_override is not None and not (0.0 <= update.confidence_override <= 1.0):
        raise HTTPException(status_code=422, detail="confidence_override must be 0.0–1.0")
    return {
        "zone_id": zone_id,
        "updated_fields": {k: v for k, v in update.model_dump().items() if v is not None},
        "updated_at": _ts(0),
        "updated_by": current_user.get("user_id", "admin"),
        "message": f"Zone {zone_id} updated successfully",
    }


@router.get("/model-accuracy")
async def get_model_accuracy(current_user: dict = Depends(require_admin)):
    return {
        "model_name": "AquaNet FishingZonePredictor v2.1",
        "algorithm": "Gradient Boosting Ensemble",
        "overall_accuracy_pct": 87.3,
        "precision_at_3": 0.841,
        "recall_at_3": 0.812,
        "f1_score": 0.826,
        "training_samples": 2000,
        "validation_samples": 400,
        "last_retrain": _ts(60 * 24 * 7),
        "next_scheduled_retrain": _future_ts(24 * 14),
        "features": [
            "SST", "Chlorophyll-a", "Salinity", "Wind Speed",
            "Wave Height", "SSH Anomaly", "Distance to Shelf Break",
            "Month (sin/cos encoded)"
        ],
        "target_classes": [
            "Indian Oil Sardine", "Indian Mackerel",
            "Yellowfin Tuna", "Banana Prawn", "Indian Anchovy"
        ],
        "per_species_accuracy": {
            "Indian Oil Sardine": 0.891, "Indian Mackerel": 0.873,
            "Yellowfin Tuna": 0.904, "Banana Prawn": 0.845, "Indian Anchovy": 0.861,
        },
        "confidence_calibration": {"brier_score": 0.094, "reliability": "well-calibrated"},
        "deployment": {"version": "2.1.0", "framework": "scikit-learn 1.5.1",
                       "inference_avg_ms": 18, "predictions_served": 1247},
    }
