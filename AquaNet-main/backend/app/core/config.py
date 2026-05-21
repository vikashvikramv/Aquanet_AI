from pydantic_settings import BaseSettings
from pydantic import field_validator, model_validator
from typing import List, Union, Optional
import os
import json
import logging
from dotenv import load_dotenv

# Configure logging for configuration warnings
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("aquanet.config")

# --- STEP 2: Reliable .env Loading ---
_CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.abspath(os.path.join(_CURRENT_DIR, "..", "..")) 
ROOT_DIR = os.path.abspath(os.path.join(BASE_DIR, ".."))

_env_candidates = [
    os.path.join(ROOT_DIR, ".env"),
    os.path.join(BASE_DIR, ".env"),
]
_ENV_FILE = next((p for p in _env_candidates if os.path.isfile(p)), None)

if _ENV_FILE:
    load_dotenv(_ENV_FILE)
    logger.info(f"Loaded configuration from {_ENV_FILE}")

class Settings(BaseSettings):
    # App
    APP_NAME: str = "AquaNet AI"
    DEBUG: bool = False
    SECRET_KEY: str = "aquanet-super-secret-key-change-in-production-32chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

    # --- Database Settings (PostgreSQL Preferred) ---
    POSTGRES_SERVER: Optional[str] = None
    POSTGRES_USER: Optional[str] = None
    POSTGRES_PASSWORD: Optional[str] = None
    POSTGRES_DB: Optional[str] = None
    POSTGRES_PORT: str = "5432"
    
    # Pooling
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 10
    
    # Defaults to local SQLite if Postgres vars are missing
    DATABASE_URL: Optional[str] = None

    @model_validator(mode="after")
    def assemble_db_connection(self) -> "Settings":
        """Build DATABASE_URL dynamically from components if Postgres is configured."""
        if all([self.POSTGRES_SERVER, self.POSTGRES_USER, self.POSTGRES_PASSWORD, self.POSTGRES_DB]):
            self.DATABASE_URL = (
                f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
                f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
            )
            logger.info("📡 Production Mode: PostgreSQL configured via asyncpg.")
        else:
            if not self.DATABASE_URL:
                self.DATABASE_URL = "sqlite+aiosqlite:///./aquanet.db"
            logger.info("📂 Dev Mode: Local SQLite database active.")
        return self

    # Redis
    REDIS_URL: str = "redis://localhost:6379"

    # CORS
    ALLOWED_ORIGINS: Union[List[str], str] = ["*"]

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def parse_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and v.strip():
            v_stripped = v.strip()
            if v_stripped.startswith("[") and v_stripped.endswith("]"):
                try:
                    parsed = json.loads(v_stripped)
                    if isinstance(parsed, list):
                        return [str(item).strip() for item in parsed]
                except (json.JSONDecodeError, TypeError):
                    pass
            return [s.strip() for s in v_stripped.split(",") if s.strip()]
        return v if isinstance(v, list) else ["*"]

    # --- Region / Business Logic ---
    LAT_MIN: float = 7.0; LAT_MAX: float = 14.0
    LON_MIN: float = 77.0; LON_MAX: float = 84.0
    PORT_LAT: float = 8.7642; PORT_LON: float = 78.1348
    PORT_NAME: str = "Tuticorin Harbor"

    model_config = {
        "case_sensitive": True,
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }

settings = Settings()
