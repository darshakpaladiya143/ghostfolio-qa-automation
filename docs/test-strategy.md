# Test strategy

## System under test

Ghostfolio tracks investment accounts, trades ("activities") and market prices, and derives holdings, cost basis, market value and performance from them.

| Component | Technology | Tested through |
|---|---|---|
| Web client | Angular | Playwright (Chromium) |
| REST API | NestJS | Playwright API requests |
| Database | PostgreSQL (Prisma schema) | Direct SQL |
| Cache and job queue | Redis | Indirectly, via recalculation behaviour |

## Risks and where they are covered

| Risk | Why it matters in wealth management | Coverage |
|---|---|---|
| Wrong cost basis, value or profit and loss | Clients act on these figures | Calculation tests against an independent oracle |
| Trade stored differently from what was entered | Books and records must be exact | Field-level database checks |
| Screen, API and database disagree | A figure must be the same everywhere | Cross-layer checks and SQL reconciliation |
| Invalid trades accepted | Bad data corrupts every downstream figure | Data-driven validation tests, with a check that nothing was persisted |
| Data visible without authorisation | Financial data is confidential | Unauthenticated requests rejected on protected endpoints |
| Slow portfolio pages as data grows | Advisers abandon slow tools | k6 thresholds on the portfolio endpoints |

## Calculation method

The oracle uses the average-cost method:

- Buy: investment increases by quantity × price.
- Sell: investment decreases by quantity × average cost; the difference to the sale price is realised gain.
- Market value = quantity held × latest price.
- Net profit and loss = unrealised gain + realised gain − fees.

Scenarios: single buy with a gain, single buy with a loss, averaged buys, partial sell, fractional quantities, multi-asset totals, and cash balance in net worth.

The percentage return is asserted only for single-buy scenarios, where the simple return applies. Ghostfolio weights the investment base by time once there are several cash flows, and the oracle does not reproduce that yet.

## Test data

- Every test creates a uniquely named account and a new asset symbol, and removes them afterwards.
- Assets use the `MANUAL` data source; prices are posted by the test.
- All amounts are in USD, the default base currency, so exchange rates do not affect results.

## Out of scope for now

- Multi-currency and exchange-rate effects
- Dividends, interest and liabilities in performance figures
- Time-weighted return across several cash flows
- Import and export files
- Cross-browser and mobile layouts
- Security testing beyond authorisation checks

## Entry and exit criteria

- Entry: the stack reports healthy at `/api/v1/health`.
- Exit: all functional tests pass, no k6 threshold is breached, and any failure is either fixed in the suite or logged in the [defect log](defect-log.md).
