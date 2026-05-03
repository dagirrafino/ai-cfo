# Tool Catalog

The LLM's vocabulary. Every numeric value in every AI response must trace to a call to one of these. Defined in `services/ledger/app/tools/`.

Phase 0 ships an empty registry. Phase 1 lands the first 10; Phase 2 fills out to ~25.

## Phase 1 (10 tools — runway, cash, MRR, expenses)

### Runway

- `get_runway(workspace_id)` → months of runway from cash / trailing-3-month avg burn
- `get_runway_with_revenue_assumption(workspace_id, monthly_revenue_growth_pct)` → runway under a growth assumption
- `get_cash_balance(workspace_id)` → total cash across checking/savings, with by-account breakdown
- `get_burn_rate(workspace_id, period_days=30)` → net burn for trailing N days
- `get_burn_breakdown(workspace_id, period_days=30)` → burn by category

### Revenue (Stripe-backed)

- `get_mrr(workspace_id, as_of_date=None)` → current MRR
- `get_arr(workspace_id)` → annual run rate
- `get_revenue_by_period(workspace_id, start, end)` → revenue for date range
- `get_top_customers(workspace_id, limit=10)` → top customers by revenue

### Expenses

- `get_top_expenses(workspace_id, period_days=30, limit=10)` → top expense transactions

## Phase 2 (additional ~15 tools — chat-essential)

### Revenue depth

- `get_mrr_trend(workspace_id, months=12)` → MRR over trailing N months
- `get_customer_concentration(workspace_id)` → top-5 % of total, etc.
- `get_churn_rate(workspace_id, period_months=1)` → logo churn

### Expense depth

- `get_expenses_by_category(workspace_id, period_days=30)`
- `get_recurring_expenses(workspace_id)` → identified subscriptions
- `get_unusual_transactions(workspace_id, period_days=30)` → anomalies

### P&L

- `get_pnl(workspace_id, period='monthly', months=3)`
- `get_gross_margin(workspace_id, period_days=30)`
- `compare_periods(workspace_id, metric, period_a, period_b)`

### Context

- `get_business_context(workspace_id)` → vertical, stage, base currency, recent decisions
- `get_recent_alerts(workspace_id, limit=5)`
- `search_transactions(workspace_id, query, limit=20)` → free-text search

### Scenario (Phase 1.5 / 3)

- `model_hire_impact(workspace_id, salary_annual, start_date, ramp_months=3)`
- `model_revenue_change(workspace_id, growth_pct_monthly, months=12)`
- `model_cost_change(workspace_id, category, change_pct)`

## Result contract

Every tool returns a Pydantic model that subclasses `ToolResultBase`:

```python
class ToolResultBase(BaseModel):
    computed_at: datetime
    source_transaction_ids: list[str]
    assumptions: list[str]
```

The verification layer relies on `source_transaction_ids` for citations. If your tool can't enumerate the source rows for the number it returns, that's a bug — fix the tool, don't ship without citations.

## Adding a new tool

1. Define the Pydantic input + result models in `services/ledger/app/models/`.
2. Implement the handler in `services/ledger/app/tools/<area>_tools.py`.
3. Register in `services/ledger/app/tools/tool_registry.py` with name, description, JSON Schema.
4. Write a test in `services/ledger/tests/tools/` that asserts the result + citations against fixture data.
5. Add to `docs/tool-catalog.md` (this file).

## Naming convention

- Verbs: `get_*` (read), `compute_*` (derived), `model_*` (scenario), `search_*` (text search), `compare_*` (cross-period)
- snake_case. Plural for list-returning tools (`get_top_customers`).
- Avoid `calculate_*` — it confuses the LLM about whether it should call the tool or compute itself.
