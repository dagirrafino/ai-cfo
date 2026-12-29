# Architecture

## The main rule

The model never computes numbers. It can only call typed functions in the ledger service, and every number in its answer is checked before the user sees it.

## One chat question, step by step

1. The browser posts the question to `/api/chat` in the Next.js app.
2. The route checks the session, stores the question and sends it with the last 20 messages to the AI service.
3. The AI service gives the model the question and the list of ledger tools.
4. The model asks for a tool. The AI service forwards the call to the ledger service, which reads the database and returns a structured result. This can repeat up to five times.
5. The verifier extracts every number from the draft answer and looks for it in the tool results, with a 2% tolerance for rounding. Numbers the user mentioned are allowed too.
6. If a number has no source, the draft is replaced with a message saying so. Otherwise the answer is returned with its citations.

## Services

| Service | Stack | Responsibility |
|---|---|---|
| `apps/web` | Next.js | Pages, sessions, CSV upload, chat history |
| `services/ledger` | FastAPI, asyncpg | CSV parsing, runway, burn, MRR, transaction search |
| `services/ai` | FastAPI | Model calls and number verification |
| Supabase | Postgres | Data, sign-in, row-level security |
| Inngest | | Background work after a CSV import |

The two Python services are separate so that the code that calculates money has no dependency on the code that talks to a model.

## Who can call what

| From | To | Check |
|---|---|---|
| Browser | Next.js | Supabase session cookie |
| Next.js | Supabase | The user's own token, limited by row-level security |
| Next.js | AI and ledger services | Shared key in the `X-Internal-Key` header |
| AI service | Ledger service | The same shared key |
| Inngest | Next.js | Signed requests |

Row-level security is defined in `infra/supabase/migrations/0007_rls_policies.sql`. Policies use one helper, `is_workspace_member()`, and pending invites do not count as membership.

## Known limits

- Whole numbers below 3 are not verified, because phrases like "2 accounts" are too common.
- The verifier checks that a number exists in the data, not that the sentence around it uses it correctly.
- One currency per workspace.
