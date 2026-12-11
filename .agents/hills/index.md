# Hills index - career-hub

One loop = measure → one bounded improvement → record, per hill. See
`README.md` for the file contract and integrity rules; full measured
evidence in `baseline-2026-12-02.md`.

| Hill                 | Area                                            | Fitness (summary)                                                | Metric vs target                                    | Status         | Last loop  |
| -------------------- | ----------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------- | -------------- | ---------- |
| `test-coverage`      | all workspaces                                  | jest `--coverage` per workspace                                  | increased every loop (floors are gates)             | passing        | 2026-12-02 |
| `a11y-e2e`           | e2e/visual specs                                | `npx playwright test` (+ audit:deep for memlab)                  | axe clean, baselines fresh + ≥1 new a11y rule/loop  | passing        | 2026-12-11 |
| `almost-apply-tests` | apps/almost-apply                               | `npm run check-test --workspace almost-apply`                    | fillEngine/solides/api covered                      | climbed        | 2026-12-02 |
| `file-length`        | repo-wide (global LOC)                          | global non-generated line count                                  | reduced globally each loop                          | measured       | 2026-12-02 |
| `gate-times`         | repo-wide gates & hooks                         | `time npm run verify:all` / `verify:push` / `check:fast`         | decreased every loop                                | measured       | 2026-12-02 |
| `ui-ux-guidelines`   | `.agents/skills/ui-ux-guidelines` + UI surfaces | checklist audit + skill diff                                     | ≥1 rule added/improved + violations fixed each loop | climbed        | 2026-12-11 |
| `job-board-drivers`  | apps/almost-apply drivers                       | `npm run check-test --workspace almost-apply` + board inspection | +1 valid board w/ e2e fill/advance spec per loop    | climbed        | 2026-12-07 |
| `component-reuse`    | repo-wide shared UI primitives                  | global non-generated LOC + `@career-hub/ui/components` imports   | LOC down AND ui imports up every chunk              | open           | 2026-12-11 |
| `gate-efficacy`      | repo-wide gates (vendored + repo-local + hooks) | `node scripts/gate-inventory.mjs` verdict matrix                 | every real gate: wired + spec-covered + documented  | improved       | 2026-12-11 |

† Environment-dependent: e2e needs Playwright Chromium (present locally);
linux visual baselines + audit:deep memlab need Docker.
Stryker mutation gates ride along inside `test-coverage` - core runs are
deferred to dedicated sessions (minutes-hours).

Removed 2026-12-02 (pure gate echoes - the repo already enforces them
hard): `bundle-budget`, `ts-strictness`, `clones`, `dead-code`,
`api-contract`, `lighthouse`. Kept `test-coverage` because gradual
increase beyond the floor is a real climb.

Status legend: `failing` = a gate is red now; `open` = climbable, not gated;
`passing` = gate green with headroom; `at-ceiling` = metric already optimal,
loop = verify only; `needs-env` = prerequisites missing in this environment.
