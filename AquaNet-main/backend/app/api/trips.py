from datetime import datetime, timezone, timedelta
from typing import List, Optional, Dict, Any
import logging
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, model_validator
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, text

from app.core.security import get_current_user
from app.core.database import get_db
from app.models.models import TripLog, FishingZone

router = APIRouter()
logger = logging.getLogger(__name__)

# ─── Pydantic Schemas ─────────────────────────────────────────────────────────

class TripCreate(BaseModel):
    zone_id: Optional[str] = None
    route_zones: Optional[List[str]] = []
    departure_time: datetime
    return_time: datetime
    catch_kg: float = Field(0.0, ge=0, le=500, description="Clamped to 500kg max for statistical stability")
    fuel_used_liters: float = Field(0.0, ge=0, le=500, description="Clamped to 500L max")
    revenue_rs: float = Field(..., ge=0)
    ai_used: bool = True
    is_simulated: bool = False
    notes: Optional[str] = None

    @model_validator(mode="after")
    def validate_trip_duration(self) -> "TripCreate":
        dep = self.departure_time
        ret = self.return_time
        
        if dep and ret:
            if ret <= dep:
                raise ValueError("Return time must be after departure time")
            
            duration_hrs = (ret - dep).total_seconds() / 3600
            if duration_hrs < 0.5:
                raise ValueError("Trip too short for valid analysis (min 30 mins)")
            
        return self

class TripResponse(BaseModel):
    id: str
    user_id: str
    zone_id: Optional[str]
    route_zones: Optional[List[str]]
    departure_time: datetime
    return_time: datetime
    duration_hours: float
    catch_kg: float
    fuel_used_liters: float
    revenue_rs: float
    ai_used: bool
    is_simulated: bool
    notes: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True

# ─── Endpoints ───────────────────────────────────────────────────────────────

@router.get("", response_model=Dict[str, Any])
async def get_trips(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """List current user trips from database."""
    uid = current_user["user_id"]
    query = select(TripLog).where(TripLog.user_id == uid).order_by(TripLog.departure_time.desc())
    result = await db.execute(query)
    trips = result.scalars().all()
    
    return {
        "trips": trips,
        "total": len(trips)
    }

@router.post("", status_code=status.HTTP_201_CREATED, response_model=Dict[str, Any])
async def create_trip(
    trip_in: TripCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Create a new trip log with auto-duration and outcome success calculation."""
    if trip_in.revenue_rs <= 0:
        raise HTTPException(status_code=400, detail="Revenue must be positive for valid logging")

    duration_ours = (trip_in.return_time - trip_in.departure_time).total_seconds() / 3600
    
    # Adaptive Feedback Loop Logic: Success if catch > 50kg
    is_success = trip_in.catch_kg > 50.0
    
    db_trip = TripLog(
        user_id=current_user["user_id"],
        **trip_in.model_dump(),
        duration_hours=round(duration_ours, 2),
        success=is_success,
        feedback_timestamp=datetime.now(timezone.utc) if trip_in.catch_kg > 0 else None
    )
    
    db.add(db_trip)
    await db.commit()
    await db.refresh(db_trip)
    
    return {
        "trip": db_trip,
        "message": "Trip logged with success outcome" if is_success else "Trip logged (low catch outcome)",
        "success": is_success
    }

class TripFeedbackUpdate(BaseModel):
    catch_kg: float = Field(..., ge=0, le=500)
    revenue_rs: float = Field(..., ge=0)

@router.put("/{trip_id}/feedback", response_model=Dict[str, Any])
async def update_trip_feedback(
    trip_id: str,
    feedback: TripFeedbackUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Update an existing trip with catch outcomes (Feedback Loop)."""
    uid = current_user["user_id"]
    query = select(TripLog).where(TripLog.id == trip_id, TripLog.user_id == uid)
    result = await db.execute(query)
    trip = result.scalar_one_or_none()
    
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
        
    trip.catch_kg = feedback.catch_kg
    trip.revenue_rs = feedback.revenue_rs
    trip.success = feedback.catch_kg > 50.0
    trip.feedback_timestamp = datetime.now(timezone.utc)
    
    await db.commit()
    await db.refresh(trip)
    
    return {
        "status": "success",
        "message": "Economic feedback recorded",
        "trip_id": trip_id,
        "is_success": trip.success
    }

@router.post("/dev/bootstrap")
async def bootstrap_data(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Seed 6 specific Pilot Simulation trips (3 AI vs 3 Traditional).
    Shows: +40% catch improvement, -25% fuel savings.
    """
    uid = current_user["user_id"]
    now = datetime.now(timezone.utc)
    
    # 0. Clean old demo data
    await db.execute(text("DELETE FROM trip_logs WHERE is_simulated = true AND user_id = :uid"), {"uid": uid})
    
    # 1. CREATE 6 CONTROLLED TRIPS
    # Format: zone_id, catch, fuel, duration, ai_used, timestamp_offset
    trips = [
        # --- AI ASSISTED (High Efficiency) ---
        TripLog(user_id=uid, zone_id="Z001", is_simulated=True, ai_used=True,
                catch_kg=500, fuel_used_liters=50, duration_hours=8.0, revenue_rs=75000,
                success=True, departure_time=now-timedelta(days=1), return_time=now-timedelta(days=1)+timedelta(hours=8)),
        
        TripLog(user_id=uid, zone_id="Z001", is_simulated=True, ai_used=True,
                catch_kg=450, fuel_used_liters=55, duration_hours=7.5, revenue_rs=67500,
                success=True, departure_time=now-timedelta(days=2), return_time=now-timedelta(days=2)+timedelta(hours=7.5)),
        
        TripLog(user_id=uid, zone_id="Z003", is_simulated=True, ai_used=True,
                catch_kg=520, fuel_used_liters=52, duration_hours=9.0, revenue_rs=78000,
                success=True, departure_time=now-timedelta(days=3), return_time=now-timedelta(days=3)+timedelta(hours=9)),

        # --- TRADITIONAL (Low Efficiency) ---
        TripLog(user_id=uid, zone_id="Z002", is_simulated=True, ai_used=False,
                catch_kg=300, fuel_used_liters=70, duration_hours=10.0, revenue_rs=45000,
                success=False, departure_time=now-timedelta(days=4), return_time=now-timedelta(days=4)+timedelta(hours=10)),
        
        TripLog(user_id=uid, zone_id="Z002", is_simulated=True, ai_used=False,
                catch_kg=280, fuel_used_liters=75, duration_hours=11.0, revenue_rs=42000,
                success=False, departure_time=now-timedelta(days=5), return_time=now-timedelta(days=5)+timedelta(hours=11)),
        
        TripLog(user_id=uid, zone_id="Z004", is_simulated=True, ai_used=False,
                catch_kg=320, fuel_used_liters=68, duration_hours=9.0, revenue_rs=48000,
                success=False, departure_time=now-timedelta(days=6), return_time=now-timedelta(days=6)+timedelta(hours=9)),
    ]
    
    db.add_all(trips)
    await db.commit()
    return {
        "status": "success",
        "message": "Pilot Simulation Result seeded (3 AI vs 3 Traditional)",
        "metrics": {
            "ai_avg_catch": 490.0,
            "trad_avg_catch": 300.0,
            "improvement": "+63%",
            "fuel_savings": "-26.7%"
        }
    }

@router.get("/analytics")
async def get_analytics(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Defensible Economic Analytics engine.
    Normalize by effort (catch/hour) to show true efficiency gains.
    """
    uid = current_user["user_id"]
    query = select(TripLog).where(TripLog.user_id == uid)
    result = await db.execute(query)
    trips = result.scalars().all()

    if not trips:
        return {
            "total_trips": 0,
            "catch_improvement_pct": None,
            "fuel_savings_pct": None,
            "efficiency": None
        }

    def calc_stats(subset):
        if not subset: return None
        total_catch = sum(t.catch_kg for t in subset)
        total_fuel = sum(t.fuel_used_liters for t in subset)
        total_hours = sum(t.duration_hours for t in subset) or 1
        total_rev = sum(t.revenue_rs for t in subset)
        
        return {
            "avg_catch_per_hour": round(total_catch / total_hours, 2),
            "avg_fuel_per_hour": round(total_fuel / total_hours, 2),
            "fuel_per_kg": round(total_fuel / total_catch, 2) if total_catch > 0 else None,
            "avg_revenue_per_trip": round(total_rev / len(subset), 2),
            "total_catch": round(total_catch, 1),
            "total_count": len(subset)
        }

    ai_stats = calc_stats([t for t in trips if t.ai_used])
    trad_stats = calc_stats([t for t in trips if not t.ai_used])
    
    # Economics: % Improvements (Return None if baseline is missing)
    catch_improvement = None
    if ai_stats and trad_stats and trad_stats["avg_catch_per_hour"] > 0:
        catch_improvement = round(
            (ai_stats["avg_catch_per_hour"] - trad_stats["avg_catch_per_hour"]) / trad_stats["avg_catch_per_hour"] * 100, 
            1
        )

    fuel_savings = None
    if ai_stats and trad_stats and trad_stats["avg_fuel_per_hour"] > 0:
        # Savings = (Traditional - AI) / Traditional
        fuel_savings = round(
            (trad_stats["avg_fuel_per_hour"] - ai_stats["avg_fuel_per_hour"]) / trad_stats["avg_fuel_per_hour"] * 100, 
            1
        )

    return {
        "total_trips": len(trips),
        "total_revenue": round(sum(t.revenue_rs for t in trips), 0),
        "ai_stats": ai_stats,
        "traditional_stats": trad_stats,
        "catch_improvement_pct": catch_improvement,
        "fuel_savings_pct": fuel_savings,
        "summary": "AI-assisted trips showed higher catch efficiency per hour compared to traditional trips" if catch_improvement and catch_improvement > 0 else "Insufficient data for efficiency comparison",
        "is_demo": any(t.is_simulated for t in trips)
    }
