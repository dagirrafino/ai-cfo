# AI service

Sends questions to the model, runs the ledger tools it asks for, and verifies the numbers in the answer. See [ARCHITECTURE.md](../../ARCHITECTURE.md) for the full flow.

## Run it

```bash
uv venv
source .venv/bin/activate
uv pip install -e ".[dev]"
cp .env.example .env
uvicorn app.main:app --reload --port 8002
```

The ledger service has to be running as well.

## Test it

```bash
pytest
```
