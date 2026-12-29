# Ledger Service

FastAPI service that owns deterministic financial computations and LLM tool functions for AI CFO.

**Architectural rule:** every numeric value rendered by the AI flows through one of the typed tool functions defined here. The LLM never invents numbers. See `ARCHITECTURE.md`.

## Layout

```
app/
  main.py            # FastAPI entry, lifespan handles pool init
  config.py          # pydantic-settings — env-driven config
  db.py              # asyncpg connection pool
  auth.py            # internal API key dependency
  logging_config.py  # structlog setup
  models/            # Pydantic result shapes (RunwayResult, MRRResult, …)
  routes/            # HTTP routes — health, metrics
  services/          # Phase 1+: runway.py, burn.py, mrr.py, pnl.py, anomaly.py …
  tools/             # LLM tool registry — populated in Phase 1+
  workers/           # Phase 1+: sync_stripe.py, sync_qbo.py, snapshot_metrics.py
tests/
```

## Local dev

```bash
# Install uv: https://docs.astral.sh/uv/
uv venv
source .venv/bin/activate    # or .venv\Scripts\activate on Windows
uv pip install -e ".[dev]"

# Configure env (uses Supabase local Postgres on port 54322 by default)
cp ../../.env.local.example .env

# Run
uvicorn app.main:app --reload --port 8001
```

Open http://localhost:8001/docs for the interactive API.

## Tests

```bash
pytest
```

## Deploy (Phase 0b)

```bash
fly launch --no-deploy        # only the first time, to create the app
fly secrets set DATABASE_URL=...
fly secrets set INTERNAL_API_KEY=...
fly deploy
```
