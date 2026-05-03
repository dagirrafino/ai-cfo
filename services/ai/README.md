# AI Service

LLM orchestration, chat chain, verification layer for AI CFO.

**The rule:** this service never computes numbers. It only narrates results returned by the ledger service's typed tool functions, and verifies each numeric token in the LLM output against those results before returning to the caller. See `/PRD.md` §2.3 and §6.

## Layout

```
app/
  main.py            # FastAPI entry, lifespan
  config.py          # env-driven config (model selection, tolerances)
  auth.py            # internal API key dependency
  logging_config.py  # structlog setup
  ledger_client.py   # async HTTP client to the ledger service
  routes/            # /internal/ai/chat, /digest, /insights
  chains/            # Phase 2: chat_chain, digest_chain, insight_chain
  prompts/           # system_prompt.md, digest_prompt.md, …
  verification/      # number_verifier, citation_builder
  memory/            # conversation_memory, business_context
tests/
```

## Local dev

```bash
uv venv
source .venv/bin/activate
uv pip install -e ".[dev]"
cp ../../.env.local.example .env
uvicorn app.main:app --reload --port 8002
```

## Tests

```bash
pytest
```

## Deploy (Phase 0b)

```bash
fly launch --no-deploy
fly secrets set ANTHROPIC_API_KEY=...
fly secrets set INTERNAL_API_KEY=...
fly secrets set LEDGER_SERVICE_URL=https://ai-cfo-ledger.internal:8001
fly deploy
```
