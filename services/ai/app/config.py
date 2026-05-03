"""AI service configuration."""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    service_name: str = Field(default="ai-cfo-ai")
    environment: str = Field(default="development")
    log_level: str = Field(default="info")
    port: int = Field(default=8002)

    # Internal auth
    internal_api_key: str | None = Field(default=None)

    # Downstream service
    ledger_service_url: str = Field(default="http://localhost:8001")

    # LLM providers
    anthropic_api_key: str | None = Field(default=None)
    openai_api_key: str | None = Field(default=None)

    # Model selection — easy to swap as new versions ship
    model_reasoning: str = Field(default="claude-sonnet-4-5")
    model_cheap: str = Field(default="claude-haiku-3-5")
    embeddings_model: str = Field(default="text-embedding-3-small")

    # Verification tolerances (PRD §6.3)
    number_match_tolerance: float = Field(default=0.01)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
