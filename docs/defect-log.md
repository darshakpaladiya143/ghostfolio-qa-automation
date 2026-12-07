# Defect log

Record every genuine product defect the suite finds. Before reporting upstream, reproduce it on the latest Ghostfolio release and search the existing issues at https://github.com/ghostfolio/ghostfolio/issues.

| ID | Date | Ghostfolio version | Area | Summary | Severity | Found by (test) | Upstream issue | Status |
|---|---|---|---|---|---|---|---|---|
| GF-001 | 2026-11-18 | 3.100.0 | Activities API | A custom (MANUAL) asset created by a BUY through the API cannot then be sold through the API | Medium (API users only; a workaround exists) | `tests/api/activities.spec.ts` "a custom asset bought through the API can then be sold" | Not reported yet | Candidate: check for an existing issue and confirm it is not intended before reporting |

## GF-001 details

- **Version and environment:** Ghostfolio 3.100.0, official Docker image, fresh database.
- **Steps to reproduce:**
  1. `POST /api/v1/activities` with `type: BUY`, `dataSource: MANUAL`, a new UUID as `symbol`, `currency: USD`, `quantity: 10`, `unitPrice: 100`, `fee: 0`. Response: 201.
  2. `POST /api/v1/activities` with the same `symbol` and `dataSource`, `type: SELL`, `quantity: 1`.
- **Expected result:** 201; the position is reduced to 9 units.
- **Actual result:** 400 with `activity.symbol ("<uuid>") cannot be resolved by the data source ("MANUAL")`.
- **Likely cause (from reading the source):** step 1 creates the asset profile without a name. Validation skips the lookup for a MANUAL BUY, but for a SELL it looks the profile up and rejects it when the name is empty.
- **Workaround:** set a name on the asset profile (`PATCH /api/v1/admin/profile-data/MANUAL/<symbol>`), after which the SELL succeeds.
- **Impact:** scripts and integrations that book trades for custom assets through the API cannot record sales without an extra administrator call.

## Report format

- **Title:** what is wrong, in one line
- **Version and environment:** image tag, browser if relevant
- **Steps to reproduce:** numbered, with exact inputs
- **Expected result:** with the calculation shown where figures are involved
- **Actual result:** response body, screenshot or SQL output
- **Impact:** who is affected and how
