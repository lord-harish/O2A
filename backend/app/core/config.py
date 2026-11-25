from __future__ import annotations

import json
from pathlib import Path
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    PROJECT_NAME: str = "O2A — Order to Audit"
    VERSION: str = "1.0.0"
    DATABASE_URL: str = f"sqlite:///{(BACKEND_DIR / 'o2a.db').as_posix()}"
    SECRET_KEY: str = "dev-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    FIREBASE_PROJECT_ID: str = "o2a-f25ff"
    FIREBASE_CREDENTIALS_PATH: str | None = None
    FIREBASE_SERVICE_ACCOUNT_JSON: str | None = None

    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_DIR / ".env"), str(BACKEND_DIR.parent / ".env")),
        extra="ignore",
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def resolve_sqlite_relative_path(cls, v: str) -> str:
        if isinstance(v, str) and v.startswith("sqlite:///./"):
            rel_name = v.removeprefix("sqlite:///./")
            return f"sqlite:///{(BACKEND_DIR / rel_name).as_posix()}"
        return v

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("["):
                return json.loads(v)
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v


settings = Settings()
