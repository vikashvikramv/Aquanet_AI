from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings
import logging

logger = logging.getLogger("aquanet.database")

# ─── Production Engine Configuration ──────────────────────────────────────────
# Optimized for PostgreSQL (asyncpg) with high-concurrency pooling
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    
    # ─── Pool Optimizations (Production Ready) ────────────────────────────────
    pool_size=settings.DB_POOL_SIZE,        # Dynamic concurrent connections baseline
    max_overflow=settings.DB_MAX_OVERFLOW,   # Dynamic burst expansion
    pool_recycle=1800,       # Recycle connections every 30m to prevent stale idle
    pool_pre_ping=True,      # Verify connectivity before checkout (detects DB restarts)
    pool_use_lifo=True,      # Use LIFO to keep 'hot' connections active
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False
)

class Base(DeclarativeBase):
    """SQLAlchemy 2.0 style Declarative Base"""
    pass

async def get_db():
    """
    Asynchronous dependency to provide a fresh DB session per request.
    Ensures safe commit/rollback and connection release.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception as e:
            logger.error(f"Database session error: {e}")
            await session.rollback()
            raise
        finally:
            await session.close()
