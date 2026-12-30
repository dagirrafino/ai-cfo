# Architecture

AI CFO is a static Next.js site. All pages are built ahead of time, and everything that touches financial data runs in the browser.

```mermaid
flowchart LR
    CSV[Bank statement] --> Import[lib/import]
    Import --> Store[(IndexedDB)]
    Store --> Ledger[lib/finance]
    Ledger --> Pages[Pages and charts]
    Ledger --> Answers[lib/assistant]
    Answers --> Pages
    Answers -. only with your own key .-> API[Anthropic API]
```

## Where things are

| Path in `apps/web`  | What it holds                                                               |
| ------------------- | --------------------------------------------------------------------------- |
| `lib/import`        | CSV parsing, and working out which column means what                        |
| `lib/finance`       | Categories, balances, runway, recurring payments, insights and forecasts    |
| `lib/assistant`     | Built-in answers, the functions for the language model and the number check |
| `lib/store`         | IndexedDB and backup files                                                  |
| `components/charts` | Line and bar charts in SVG                                                  |
| `components/app`    | One file per page, plus navigation and the workspace store                  |
| `app`               | Routes                                                                      |
| `tests`, `e2e`      | Unit tests and browser tests                                                |

Nothing in `lib/finance`, `lib/import` or `lib/assistant` depends on React or the browser's storage, so all of it can be tested as plain functions.

## Decisions

**No server.** Version 0.1 had a database, sign-in and two Python services. For one founder with one bank account that was a lot to run and a lot of trust to ask for. The calculations are light enough for a phone: 20,000 transactions load in under half a second on a laptop. The price is that data does not sync between devices. Backups cover that by hand.

**Money is counted in whole cents.** Amounts are integers from the moment they are read, so sums are exact.

**One known balance.** The app stores the bank balance on one day and counts forwards and back from it. When a new statement has a balance too, the two are compared, which shows missing or double transactions.

**Averages use full months.** Runway is the balance divided by the average result of the last three complete months. A month that the statement covers only partly is shown, but left out of the average. With less than a full month of data the app scales up what there is and says so.

**The workspace is one record.** Each change reads the stored record, applies the change and writes it back in one transaction. Two open tabs therefore can't undo each other's work, and a change is saved completely or not at all.

**Every number in a model's answer needs a source.** `lib/assistant/verify.ts` collects the numbers from the function results and accepts a figure only if it is a correct rounding of one of them. Small counts such as "3 months" pass. A correct number can still be described wrongly, which is why answers also link to the transactions.
