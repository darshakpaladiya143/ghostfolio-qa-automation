# Ghostfolio QA Automation

A multi-layer test automation suite for [Ghostfolio](https://github.com/ghostfolio/ghostfolio), an open-source wealth management application (Angular, NestJS, PostgreSQL, Redis).

This is an independent demonstration project. It is not affiliated with Ghostfolio and contains no client data.

## What it covers

| Layer | Tool | What is verified | Location |
|---|---|---|---|
| UI | Playwright, page objects | Sign-in, log-out, account creation, activity listing | `tests/ui`, `src/pages` |
| API | Playwright API client | CRUD, authorisation, 10 data-driven validation rules | `tests/api`, `src/api` |
| Database | PostgreSQL (`pg`) | Field-level persistence, API-vs-table agreement, SQL reconciliation, ledger integrity | `tests/db`, `src/db` |
| Calculation | Independent oracle (`decimal.js`) | Cost basis, market value, profit and loss, return, net worth | `tests/calc`, `src/calc` |
| Performance | k6 | p95 response-time thresholds on portfolio APIs under 10 virtual users | `perf` |
| CI and reporting | GitHub Actions, Allure | Every push and nightly; report published to GitHub Pages | `.github/workflows` |

### Design decisions

- **Deterministic prices.** Tests use Ghostfolio's `MANUAL` data source and set every market price themselves, so results never depend on live markets.
- **Independent oracle.** Expected figures come from `src/calc/portfolio-calculator.ts`, which shares no code with the application and is itself unit-tested against hand-worked numbers.
- **Isolated data.** Each test creates its own account, filters by it, and deletes it afterwards, so tests run in parallel.
- **Read-only database access.** Data is created through the API or UI and only verified in SQL, so a failure always points at the product.
- **One shared sign-in.** A setup project signs in once and reuses the session, staying within the application's rate limits.

## Prerequisites

- Node.js 20 or later
- Docker Desktop (for Ghostfolio, PostgreSQL and Redis)

## Run it

```bash
npm install
npx playwright install chromium
cp .env.example .env
npm run app:up
npm test
```

| Command | Purpose |
|---|---|
| `npm run test:unit` | Oracle unit tests; no application needed |
| `npm run test:api` / `test:db` / `test:calc` / `test:ui` | One layer at a time |
| `npm run test:perf` | k6 load test (local k6 or the Docker image) |
| `npm run demo` | UI tests in a visible, maximised browser at a slow pace, one at a time. `npm run demo -- auth` runs only matching spec files; set `DEMO_SLOW_MS` to change the pace |
| `npx playwright test --ui --project=ui` | Playwright's visual runner with a step-by-step timeline |
| `npm run report` | Build the Allure report and serve it at http://localhost:5050 |
| `npm run report:playwright` | Serve the Playwright report at http://localhost:9323 |
| `npm run app:reset` | Stop the stack and wipe the database |

The first user created in a fresh database becomes the administrator, which the calculation tests need in order to set prices. If the database already has users, either run `npm run app:reset` or put an administrator's security token in `GF_ACCESS_TOKEN` in `.env`.

## Project layout

```
docker/            Ghostfolio + PostgreSQL + Redis
src/api            Typed REST client
src/db             Read-only SQL client and named queries
src/calc           Independent calculation oracle
src/pages          Page objects
src/fixtures       Playwright fixtures (API client, DB, test-data builder)
src/data           Test-data factories
tests/             Specs by layer: ui, api, db, calc
perf/              k6 scripts
docs/              Test strategy, case-study template, defect log
```

## Documentation

- [Latest test run report](docs/test-run-report.md)
- [Test strategy](docs/test-strategy.md)
- [Case-study template](docs/case-study-template.md)
- [Defect log](docs/defect-log.md)
