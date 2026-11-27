from __future__ import annotations

import json
import os
from pathlib import Path
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


def _default_database_url() -> str:
    env_pg = os.environ.get("POSTGRES_URL") or os.environ.get("POSTGRES_PRISMA_URL")
    if env_pg:
        return env_pg
    if os.environ.get("VERCEL"):
        return "sqlite:////tmp/o2a.db"
    return f"sqlite:///{(BACKEND_DIR / 'o2a.db').as_posix()}"


class Settings(BaseSettings):
    PROJECT_NAME: str = "O2A — Order to Audit"
    VERSION: str = "1.0.0"
    DATABASE_URL: str = _default_database_url()
    SECRET_KEY: str = "dev-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]
    FRONTEND_URL: str | None = None
    AUTO_SEED_DEMO: bool = False
    FIREBASE_PROJECT_ID: str = "o2a-f25ff"
    FIREBASE_CREDENTIALS_PATH: str | None = None
    FIREBASE_SERVICE_ACCOUNT_JSON: str | None = None

    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_DIR / ".env"), str(BACKEND_DIR.parent / ".env")),
        extra="ignore",
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def resolve_database_url(cls, v: str) -> str:
        if not isinstance(v, str):
            return v
        v = v.strip()
        if v.startswith("postgres://"):
            return "postgresql+psycopg://" + v.removeprefix("postgres://")
        if v.startswith("postgresql://"):
            return "postgresql+psycopg://" + v.removeprefix("postgresql://")
        if v.startswith("sqlite:///./"):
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

    def model_post_init(self, __context) -> None:
        dynamic_origins = list(self.CORS_ORIGINS)
        for env_key in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
            host = os.environ.get(env_key, "").strip()
            if host:
                origin = host if host.startswith("http") else f"https://{host}"
                if origin not in dynamic_origins:
                    dynamic_origins.append(origin)
        if self.FRONTEND_URL:
            origin = self.FRONTEND_URL.strip().rstrip("/")
            if origin and origin not in dynamic_origins:
                dynamic_origins.append(origin)
        self.CORS_ORIGINS = dynamic_origins


settings = Settings()
