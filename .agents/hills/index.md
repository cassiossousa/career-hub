# Hills index — career-hub

One loop = measure → one bounded improvement → record, per hill. See
`README.md` for the file contract and integrity rules; full measured
evidence in `baseline-2026-12-02.md`.

| Hill                 | Area                                            | Fitness (summary)                                                | Metric vs target                                    | Status         | Last loop  |
| -------------------- | ----------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------- | -------------- | ---------- |
| `test-coverage`      | all workspaces                                  | jest `--coverage` per workspace                                  | portfolio branch ≥90% (floor)                       | passing        | 2026-12-02 |
| `bundle-budget`      | apps build output                               | `npm run build` + `audit-bundle-budget.mjs`                      | reduced every loop                                  | measured       | 2026-12-02 |
| `a11y-e2e`           | e2e/visual specs                                | `npx playwright test` (+ audit:deep for memlab/lighthouse)       | axe clean, baselines fresh                          | attempt-failed | 2026-12-02 |
| `ts-strictness`      | apps/professional-portfolio                     | `tsc -b` with strict flags                                       | 0 errors under aligned flags                        | climbed        | 2026-12-02 |
| `clones`             | repo-wide                                       | `npm run check:clones`                                           | 0 clones                                            | at-ceiling     | 2026-12-02 |
| `dead-code`          | repo-wide                                       | `npm run check:dead`                                             | 0 knip issues                                       | at-ceiling     | 2026-12-02 |
| `api-contract`       | apps/job-tracker                                | `check:api-mocks` + `check:mock-contract` + `check:api-contract` | all fresh                                           | passing        | 2026-12-02 |
| `almost-apply-tests` | apps/almost-apply                               | `npm run test --workspace almost-apply`                          | fillEngine/solides covered                          | climbed        | 2026-12-02 |
| `file-length`        | repo-wide (global LOC)                          | global non-generated line count                                  | reduced globally each loop                          | measured       | 2026-12-02 |
| `lighthouse`         | apps/professional-portfolio                     | `npm run check:lighthouse`                                       | floors 0.75/0.9/0.9/CLS 0.1                         | deferred       | 2026-12-02 |
| `gate-times`         | repo-wide gates & hooks                         | `time npm run verify:all` / `verify:push` / `check:fast`         | decreased every loop                                | measured       | 2026-12-02 |
| `ui-ux-guidelines`   | `.agents/skills/ui-ux-guidelines` + UI surfaces | checklist audit + skill diff                                     | ≥1 rule added/improved + violations fixed each loop | deferred       | 2026-12-02 |

† Environment-dependent: e2e/lighthouse need Playwright Chromium (present
locally); linux visual baselines + audit:deep memlab need Docker;
`check:api-contract` needs the sibling `job-tracker-api` checkout.
Stryker mutation gates ride along inside `test-coverage` — core runs are
deferred to dedicated sessions (minutes–hours).

Status legend: `failing` = a gate is red now; `open` = climbable, not gated;
`passing` = gate green with headroom; `at-ceiling` = metric already optimal,
loop = verify only; `needs-env` = prerequisites missing in this environment.
