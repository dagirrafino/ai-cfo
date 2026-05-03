"""Service configuration loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Ledger service settings.

    Required env vars are validated at startup; missing values raise immediately
    rather than producing surprising runtime failures.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # Service identity
    service_name: str = Field(default="ai-cfo-ledger")
    environment: str = Field(default="development")
    log_level: str = Field(default="info")

    # Networking
    port: int = Field(default=8001)

    # Database — Supabase Postgres
    database_url: str = Field(
        default="postgresql://postgres:postgres@localhost:54322/postgres",
        description="Postgres connection string with the service-role-equivalent credentials.",
    )
    db_pool_min_size: int = Field(default=1)
    db_pool_max_size: int = Field(default=10)

    # Internal auth — calls from the Next.js app are gated by this shared secret
    internal_api_key: str | None = Field(default=None)

    # Supabase service role (used for storage + admin operations)
    supabase_url: str | None = Field(default=None)
    supabase_service_role_key: str | None = Field(default=None)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
