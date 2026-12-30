# AI CFO

Know how long your money lasts. Drop in a bank statement and see runway, burn and profit, ask questions about them, and try a plan before you commit to it. Everything is calculated in your own browser, without an account.

**[Open the app](https://ai-cfo-web-indol.vercel.app)** · [Try it with an example company](https://ai-cfo-web-indol.vercel.app/start?example)

![The overview, with 8.5 months of runway and a forecast of the balance](docs/overview.png)

## What it does

- **Reads bank statements.** CSV files with English, Dutch, German or Indonesian column names, European and American number formats, and separate debit and credit columns. Overlapping files are not counted twice, and the balance in the file is checked against the transactions.
- **Shows where you stand.** Runway, average burn, a forecast of the balance, cash flow and a profit and loss statement by month. Funding, loans and transfers change the balance, but never count as revenue or burn.
- **Points things out.** Short runway, cost jumps, double charges, price rises and dependence on one customer.
- **Answers questions.** "Where did my money go last month?" or "What if I hire someone for $5,000 a month?" Each answer links to the transactions behind it.
- **Compares plans.** Scenarios show what a hire, a cut or a new round does to your runway.
- **Keeps track of decisions.** Write down what you expect, and later see what really happened.

## How answers stay correct

The built-in answers use fixed rules and the same calculations as the rest of the app, so there is no language model that could make up a number.

For free-form questions you can connect Claude with your own Anthropic API key. It never does the arithmetic:

1. The model picks from a set of functions, such as `get_period` or `run_scenario`. They run in the browser.
2. It writes an answer from the results.
3. Every number in that answer is looked up in the results. If one is not there, the model gets one chance to correct it. After that the answer is dropped and the built-in one is shown.

## Privacy

Transactions are stored in IndexedDB on your own device. There is no server that receives them, and the content security policy blocks connections to anywhere but this site and the Anthropic API. That API is only used after you add a key. See [SECURITY.md](SECURITY.md).

## Run it locally

You need Node 22 or newer and pnpm 9. There are no environment variables to set.

```bash
pnpm install
pnpm dev
```

| Command                                      | What it does                                                      |
| -------------------------------------------- | ----------------------------------------------------------------- |
| `pnpm test`                                  | Unit tests for the parser, the calculations and the answers       |
| `pnpm build && pnpm test:e2e`                | Browser tests on desktop and phone sizes, including accessibility |
| `pnpm lint`, `pnpm typecheck`, `pnpm format` | Code checks                                                       |

The browser tests need a browser: run `pnpm --filter @ai-cfo/web exec playwright install chromium` once, or set `PLAYWRIGHT_CHANNEL=chrome` to use the one you have.

How the code is organised is described in [ARCHITECTURE.md](ARCHITECTURE.md). Version 0.1, which used Supabase and two Python services, is kept under the [v0.1.0 tag](https://github.com/dagirrafino/ai-cfo/tree/v0.1.0).

## Limits

- Data lives in one browser. Use a backup to move it to another device.
- One currency per company. Amounts are not converted.
- Figures are based on when money moved, not on invoice dates.
- A forecast repeats your average month. It does not know about seasons or late payments.

AI CFO helps you think. It is not financial, legal or tax advice.
