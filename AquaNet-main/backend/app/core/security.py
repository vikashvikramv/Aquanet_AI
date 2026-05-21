"""
AquaNet AI — Security Module
JWT authentication + bcrypt password hashing.
Uses bcrypt directly (not passlib) for Python 3.13 + bcrypt 4.x compatibility.

Supports BOTH Swagger UI (HTTPBearer) and frontend (OAuth2PasswordBearer).
"""

from datetime import datetime, timedelta, timezone
from typing import Optional
import logging

import bcrypt
from jose import ExpiredSignatureError, JWTError, jwt
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials, OAuth2PasswordBearer
from app.core.config import settings

logger = logging.getLogger("aquanet.security")

# ─── Security Schemes ────────────────────────────────────────────────────────
# HTTPBearer  → Swagger UI "Authorize" button (paste raw JWT)
# OAuth2      → Frontend requests with "Authorization: Bearer <token>"
# We accept EITHER scheme so both Swagger and the React frontend work.

bearer_scheme = HTTPBearer(
    auto_error=False,
    description="Paste your JWT token here (without 'Bearer ' prefix)",
)

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/auth/login",
    auto_error=False,
)


# ─── Password hashing (direct bcrypt) ────────────────────────────────────────

def hash_password(password: str) -> str:
    """Hash a password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


# ─── JWT token management ────────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create a signed JWT with expiry."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    encoded = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    logger.info(f"Token created for sub={data.get('sub')} expires={expire.isoformat()}")
    return encoded


def _clean_token(raw: str) -> str:
    """Strip accidental 'Bearer ' prefix if user pasted it into Swagger."""
    token = raw.strip()
    # Guard against double-prefix: "Bearer Bearer <jwt>" or "Bearer <jwt>" pasted in Swagger
    while token.lower().startswith("bearer "):
        token = token[7:].strip()
    return token


def decode_token(token: str) -> dict:
    """Decode and validate a JWT. Raises 401 with specific error messages."""
    clean = _clean_token(token)
    logger.debug(f"Decoding token: {clean[:20]}...")

    try:
        payload = jwt.decode(clean, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        logger.debug(f"Decoded payload: sub={payload.get('sub')} role={payload.get('role')}")
        return payload

    except ExpiredSignatureError:
        logger.warning("Token decode failed: expired")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except JWTError as e:
        logger.warning(f"Token decode failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Token malformed: {e}",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ─── Dependencies (for route injection) ──────────────────────────────────────

async def _extract_token(
    http_creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    oauth2_token: Optional[str] = Depends(oauth2_scheme),
    request: Request = None,
) -> str:
    """
    Extract JWT from any supported source:
      1. HTTPBearer (Swagger UI)
      2. OAuth2PasswordBearer (frontend)
      3. Raw Authorization header as fallback
    """
    # Source 1: HTTPBearer scheme
    if http_creds and http_creds.credentials:
        logger.debug("Token from HTTPBearer scheme")
        return http_creds.credentials

    # Source 2: OAuth2 scheme
    if oauth2_token:
        logger.debug("Token from OAuth2 scheme")
        return oauth2_token

    # Source 3: Manual header extraction as last resort
    if request:
        auth_header = request.headers.get("authorization", "")
        if auth_header:
            logger.debug(f"Token from raw header: {auth_header[:30]}...")
            # Strip "Bearer " prefix if present
            if auth_header.lower().startswith("bearer "):
                return auth_header[7:].strip()
            return auth_header.strip()

    logger.warning("No token found in request")
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Not authenticated — no token provided",
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_current_user(
    token: str = Depends(_extract_token),
) -> dict:
    """Extract current user from JWT. Returns dict with user_id, role, username."""
    payload = decode_token(token)
    user_id = payload.get("sub")
    if not user_id:
        logger.warning(f"Token missing 'sub' field. Payload keys: {list(payload.keys())}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing 'sub' field in token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return {
        "user_id": user_id,
        "role": payload.get("role", "fisherman"),
        "username": payload.get("username", ""),
    }


async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Require admin role. Raises 403 if not admin."""
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user
