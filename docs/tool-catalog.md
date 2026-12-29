# Ledger tools

The functions the model can call. They live in `services/ledger/app/tools/`.

| Tool | Returns |
|---|---|
| `get_runway` | Months of runway, cash balance and monthly burn |
| `get_cash_balance` | Total cash, split by account |
| `get_burn_rate` | Burn over a period |
| `get_mrr` | Monthly recurring revenue |
| `search_transactions` | Transactions matching a text search |

Every result includes `computed_at`, `source_transaction_ids` and `assumptions`, which the app shows as citations.

## Adding a tool

1. Add a result model in `services/ledger/app/models/`.
2. Write the function in `services/ledger/app/tools/` and register it in `TOOL_REGISTRY`.
3. Import the module in `services/ledger/app/main.py`.
4. Add a test and a row in the table above.
