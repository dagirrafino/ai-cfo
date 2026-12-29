# Ledger service

Parses bank CSV files and calculates runway, burn and MRR. The AI service can only get numbers from here. See [ARCHITECTURE.md](../../ARCHITECTURE.md) for the full flow.

## Run it

```bash
uv venv
source .venv/bin/activate    # .venv\Scripts\activate on Windows
uv pip install -e ".[dev]"
cp .env.example .env
uvicorn app.main:app --reload --port 8001
```

The API reference is at http://localhost:8001/docs.

## Test it

```bash
pytest
```
