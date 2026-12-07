# Case study template

Copy this page for each case study on the website. Replace every bracketed item with real figures from your own runs; do not publish numbers you have not measured.

---

## [Title: e.g. "Verifying portfolio calculations in a wealth management platform"]

**Type:** Independent demonstration project on open-source software (Ghostfolio). Not client work.

### The challenge

[Two or three sentences. What can go wrong in this kind of system and what it costs: wrong profit-and-loss figures, records that differ between screen and database, slow dashboards.]

### Approach

| Layer | What I built | Why |
|---|---|---|
| UI | [n] Playwright tests with page objects | [reason] |
| API | [n] tests including [n] validation rules | [reason] |
| Database | [n] SQL checks and reconciliations | [reason] |
| Calculation | Independent oracle with [n] scenarios | [reason] |
| Performance | k6 with p95 thresholds | [reason] |

### Results

- Tests: [total], run time [minutes] in CI
- Defects found: [n], of which [n] reported upstream: [links to GitHub issues]
- Performance: p95 of [endpoint] was [ms] at [n] virtual users

### Evidence

- Repository: [link]
- Live Allure report: [GitHub Pages link]
- Demo video (2 to 3 minutes): [link]

### What this means for your project

[Three bullets mapping the work to a client's needs, e.g. fee calculation checks, regulatory record accuracy, release confidence through CI.]
