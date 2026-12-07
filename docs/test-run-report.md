# Test run report

| | |
|---|---|
| Date | 18 November 2026 |
| System under test | Ghostfolio 3.100.0 (official Docker image), PostgreSQL 15, Redis 8 |
| Environment | Local Docker Desktop on Windows 11, Chromium (headless) |
| Suite | 55 Playwright tests + 1 k6 load test |
| Result | **55 passed, 0 failed**; all k6 thresholds met |
| Functional run time | 13.4 seconds (6 parallel workers) |

## Functional results by layer

| Layer | Tests | Passed | Notes |
|---|---|---|---|
| Setup (sign-in) | 1 | 1 | |
| Oracle unit tests | 9 | 9 | No application needed |
| API | 20 | 20 | Includes 1 expected failure pinned to GF-001 |
| Database | 8 | 8 | |
| Calculation | 7 | 7 | |
| UI | 6 | 6 | |
| Mobile / cross-browser | 0 | 0 | Not in scope yet |
| **Total** | **55** | **55** | |

"Expected failure" means the test asserts the correct behaviour, is known to fail because of a product issue, and is reported as passed while that issue exists. It will turn red when the issue is fixed, which is the signal to remove the marker.

## Calculation scenarios verified

Each figure Ghostfolio reported matched the independently recomputed value to 2 decimal places.

| Scenario | Invested | Market value | Net profit / loss |
|---|---|---|---|
| Single buy, price up (10 @ 100, fee 5, now 120) | 1,000.00 | 1,200.00 | 195.00 |
| Single buy, price down (20 @ 50, fee 2.50, now 40) | 1,000.00 | 800.00 | -202.50 |
| Two buys (10 @ 100, 10 @ 120, fees 2, now 130) | 2,200.00 | 2,600.00 | 398.00 |
| Buys then partial sell (as above, sell 5 @ 130, fees 3, now 140) | 1,650.00 | 2,100.00 | 547.00 |
| Fractional (0.375 @ 1,333.33, fee 0.99, now 1,401.07) | 500.00 | 525.40 | 24.41 |
| Two assets in one account | 2,000.00 | 2,000.00 | -7.50 |
| Cash balance of 500 with one holding | Net worth = value + 500 | | |

## Performance results (k6)

Load: ramp to 10 virtual users over 30 s, hold 1 minute, ramp down. 3,140 requests, 0 errors.

| Endpoint | p95 | Threshold | Result |
|---|---|---|---|
| Health | 7.4 ms | < 200 ms | Pass |
| Activities | 14.7 ms | < 500 ms | Pass |
| Holdings | 30.8 ms | < 1,000 ms | Pass |
| Performance | 22.8 ms | < 1,500 ms | Pass |

Limitation: the portfolio was almost empty during this run, because functional tests delete their data. These numbers are a baseline for the test harness, not evidence of how Ghostfolio performs with a large portfolio. Seeding a few thousand activities before the load test is the next improvement.

## Findings

| ID | Summary | Type |
|---|---|---|
| GF-001 | A custom asset created by a BUY through the API cannot then be sold through the API | Candidate product defect; see [defect log](defect-log.md) |

## Issues found in the test suite itself during the first live run

The first run against the live application gave 50 passed and 4 failed. Both causes were fixed:

1. **Time zone in the database client.** The PostgreSQL driver read UTC timestamps in the machine's local zone (UTC+5:30), shifting dates by 5.5 hours. The client now parses them as UTC.
2. **GF-001.** Three tests sold a custom asset and hit the product behaviour above. The test-data builder now names the asset first, as the web client does, and a dedicated test pins the underlying issue.

## Where the evidence is

- Allure report: `allure-report/index.html` (single file, opens by double-click)
- Playwright HTML report: `playwright-report/index.html`
- k6 summary: `perf/results/summary.json`
