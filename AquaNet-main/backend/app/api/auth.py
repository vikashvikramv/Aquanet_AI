"""
Authentication endpoints.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from typing import Optional, Dict
import logging
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import verify_password, hash_password, create_access_token, get_current_user
from app.core.database import get_db
from app.models.models import User, UserRole

router = APIRouter()
logger = logging.getLogger(__name__)

# ─── Port Configuration ───────────────────────────────────────────────────────
PORTS = {
    "Tuticorin": {"lat": 8.7642, "lon": 78.1348},
    "Rameshwaram": {"lat": 9.2876, "lon": 79.3129},
    "Nagapattinam": {"lat": 10.7650, "lon": 79.8431}
}

# ─── Pydantic Schemas ─────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str

class RegisterRequest(BaseModel):
    phone: str
    username: str
    full_name: str
    password: str
    port_name: str = "Tuticorin"
    vessel_reg: Optional[str] = None
    language: str = "en"

class PortUpdateRequest(BaseModel):
    port_name: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: Dict

class UserProfile(BaseModel):
    id: str
    username: str
    full_name: Optional[str]
    phone: str
    role: str
    port_name: str
    port_lat: float
    port_lon: float
    language: str

# ─── Endpoints ────────────────────────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse)
async def login(request: LoginRequest, db: AsyncSession = Depends(get_db)):
    """Authenticate and return JWT."""
    result = await db.execute(select(User).where(User.username == request.username))
    user = result.scalar_one_or_none()
    
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
        )

    token = create_access_token(
        data={"sub": user.id, "role": user.role, "username": user.username}
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "phone": user.phone,
            "role": user.role,
            "port_name": user.port_name,
            "port_lat": user.port_lat,
            "port_lon": user.port_lon,
            "language": user.language,
        }
    }

@router.post("/register")
async def register(request: RegisterRequest, db: AsyncSession = Depends(get_db)):
    """Register a new fisherman account."""
    # Validate port
    if request.port_name not in PORTS:
        raise HTTPException(status_code=400, detail=f"Invalid port. Choose from: {list(PORTS.keys())}")

    # Check existing
    result = await db.execute(select(User).where(User.username == request.username))
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Username already registered")

    port_coords = PORTS[request.port_name]
    
    new_user = User(
        phone=request.phone,
        username=request.username,
        full_name=request.full_name,
        password_hash=hash_password(request.password),
        role=UserRole.FISHERMAN,
        port_name=request.port_name,
        port_lat=port_coords["lat"],
        port_lon=port_coords["lon"],
        vessel_reg=request.vessel_reg,
        language=request.language
    )
    
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    return {"message": "Registration successful", "user_id": new_user.id}

@router.get("/me", response_model=UserProfile)
async def get_me(current_user=Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Get current user's profile."""
    result = await db.execute(select(User).where(User.id == current_user["user_id"]))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return user

@router.patch("/me", response_model=UserProfile)
async def update_profile(
    request: PortUpdateRequest, 
    current_user=Depends(get_current_user), 
    db: AsyncSession = Depends(get_db)
):
    """Update user's harbor / port selection."""
    if request.port_name not in PORTS:
        raise HTTPException(status_code=400, detail="Invalid port name")

    port_coords = PORTS[request.port_name]
    
    query = update(User).where(User.id == current_user["user_id"]).values(
        port_name=request.port_name,
        port_lat=port_coords["lat"],
        port_lon=port_coords["lon"]
    ).returning(User)
    
    result = await db.execute(query)
    user = result.scalar_one()
    await db.commit()
    
    return user

@router.post("/otp/request")
async def request_otp(phone: str):
    """Send OTP to phone number (mock implementation)."""
    return {"message": f"OTP sent to {phone[-4:].rjust(10, '*')}", "expires_in": 300}


@router.post("/otp/verify")
async def verify_otp(phone: str, otp: str):
    """Verify OTP (mock: any 6-digit OTP passes)."""
    if len(otp) == 6 and otp.isdigit():
        return {"verified": True, "message": "Phone verified successfully"}
    raise HTTPException(status_code=400, detail="Invalid OTP")
