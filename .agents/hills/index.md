# Hills index - career-hub

One loop = measure → one bounded improvement → record, per hill. See
`README.md` for the file contract and integrity rules; full measured
evidence in `baseline-2026-12-02.md`.

| Hill                         | Area                                            | Fitness (summary)                                                | Metric vs target                                      | Status                               | Last loop  |
| ---------------------------- | ----------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------ | ---------- |
| `ui-ux-guidelines`           | `.agents/skills/ui-ux-guidelines` + UI surfaces | checklist audit + skill diff                                     | ≥1 rule added/improved + violations fixed each loop   | climbed                              | 2026-12-22 |
| `job-board-drivers`          | apps/almost-apply drivers                       | `npm run check-test --workspace almost-apply` + board inspection | +1 valid board w/ e2e fill/advance spec per loop      | frozen                               | 2026-12-21 |
| `component-reuse`            | repo-wide shared UI primitives                  | global non-generated LOC + `@career-hub/ui/components` imports   | LOC down AND ui imports up every chunk                | open                                 | 2026-12-22 |
| `gate-efficacy`              | repo-wide gates (vendored + repo-local + hooks) | `node scripts/gate-inventory.mjs` verdict matrix                 | every real gate: wired + spec-covered + documented    | plateau                              | 2026-12-22 |
| `neighbors-as-good-examples` | `.agents/exemplars` registry + all surfaces     | `node .agents/exemplars/verify.mjs`                              | verified exemplars up, 9/9 areas, orphans=0, broken=0 | climbed                              | 2026-12-22 |
| `gate-eslint-boundary`       | gate↔ESLint enforcement boundary                | `grep -cvE '^\s*(#                                               | $)' scripts/data-literals-baseline.txt`               | data-literals baseline offenders → 0 | open       | 2026-12-22 |

† Environment-dependent: e2e needs Playwright Chromium (present locally);
linux visual baselines + check-audit-runtime memlab need Docker.
Stryker mutation gates run inside `verify-all` (core runs deferred to
dedicated sessions) - they are gates, not hills.

Removed 2026-12-02 (pure gate echoes - the repo already enforces them
hard): `bundle-budget`, `ts-strictness`, `clones`, `dead-code`,
`api-contract`, `lighthouse`.

Removed 2026-12-21 (registry prune - hills that only re-measured noise,
duplicated a gate-enforced metric, or never produced a real change;
evidence in `loops/2026-12-21-registry-prune.md`):

- `test-coverage` - coverage floors are Jest `coverageThreshold` gates;
  recent loops only re-measured (branch dipped 96→93.9% while passing).
  Mutation break-scores remain enforced by the Stryker gates in
  `verify-all`.
- `a11y-e2e` - its standing rule (adopt ≥1 WCAG guideline per loop)
  duplicated the `ui-ux-guidelines` hill's rule-addition duty - the same
  changes were credited to both hills. Playwright/axe green is already
  gate-enforced; the visual-baseline rule moved into
  `ui-ux-guidelines.md`.
- `almost-apply-tests` - target achieved (28 suites / 228 tests covering
  fill/, boards/, api/, messaging/, ui/); the only open item was "add a
  coverage floor", a user gate-change decision, not hill work.
- `file-length` - "improvements" were −1/−12 global-LOC churn; per-file
  length is already gated (ESLint `max-lines` 400) and global LOC grows
  with legitimate feature work, so the metric measured noise.
- `gate-times` - two loops, both `measured`, zero optimizations ever
  attempted; per-step timing already exists in the verify output.

Frozen 2026-12-22 (product reorientation - Sólides is the only active
application channel; frozen means no new boards/features, code stays
functional and re-enableable):

- `job-board-drivers` - the hill's "one more board per loop" target
  produced garnish drivers for channels the user never applies through.

Status legend: `failing` = a gate is red now; `open` = climbable, not gated;
`passing` = gate green with headroom; `at-ceiling` = metric already optimal,
loop = verify only; `needs-env` = prerequisites missing in this environment;
`frozen` = hill retired by product decision (see the hill file), not climbed.
