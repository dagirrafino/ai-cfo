"""Settings are read from upper-case environment variables."""

from __future__ import annotations

from pathlib import Path

from app.config import Settings


def test_settings_are_read_from_an_env_file(tmp_path: Path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text("ANTHROPIC_API_KEY=from-file\nINTERNAL_API_KEY=shared-key\n")
    settings = Settings(_env_file=env_file)
    assert settings.anthropic_api_key == "from-file"
    assert settings.internal_api_key == "shared-key"
