---
hill: test-coverage
area: all workspaces
last-measured: 0b63d53 @ 2026-12-17
---

# Test strength & coverage

## Baseline (2026-12-02)

| Workspace              | Suites/Tests | Stmts  | Branch | Funcs  | Floor       | Status                   |
| ---------------------- | ------------ | ------ | ------ | ------ | ----------- | ------------------------ |
| professional-portfolio | 21 / 70      | 94.57% | 76.3%  | 100%   | 95/90/95/95 | FAIL                     |
| job-tracker            | 75 / 474     | 93.28% | 80.97% | 89.75% | 80 all      | pass                     |
| @career-hub/ui         | 13 / 78      | 98.31% | 92.62% | 98.82% | 95/80/95/95 | pass                     |
| @career-hub/i18n       | 2 / 11       | 100%   | 100%   | 100%   | 90 all      | pass                     |
| almost-apply           | 1 / 7        | -      | -      | -      | none        | see `almost-apply-tests` |

Portfolio branch hotspots: `services/portfolio/siteMappers.ts` 47.4%,
`services/portfolio/siteData.ts` 70%, `features/work-experience/
WorkExperience.tsx` 0%, `features/resume/Resume.tsx` 50%.

Mutation gates riding along: portfolio core break 80 (`stryker.core.config.mjs`
`{high:90, low:70, break:80}`, baseline 80.35), job-tracker core break 60,
ui core break 50 (last 53.80%), almost-apply core break 50 (onboarded
`6d0a586`, now inside `verify-all` coverage + mutation registry).

## Fitness command

```bash
npx jest --config apps/professional-portfolio/jest.config.cjs --coverage --runInBand
# parse the "All files" row; also run per-workspace variants for the others
npm run check-test:cov -- --runInBand   # portfolio + job-tracker (the gate)
```

## Target

Portfolio global floor: statements ≥95, branches ≥90, functions ≥95,
lines ≥95 - aim ≥2% margin. Never lower `coverageThreshold` to pass.

## Integrity rules

- Specs must be falsifiable - real state/behavior assertions, boundary and
  malformed-input cases (see `test-falsification` skill).
- No `diagnostics:false` escape for spec type errors - `tsc -b` is the type
  gate; fix types properly.
- Don't game coverage by testing trivial getters; cover branches that carry
  logic (guards, fallbacks, ordering, warn paths).

## Environment

Local - Jest + jsdom, no browsers needed.

## Loop log

| Date       | HEAD    | Metric before→after                                      | Change                                                                                                                                                                                                                                                                                    | Outcome  |
| ---------- | ------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 2026-12-02 | 2b1f445 | portfolio branch 76.3% → ~90.8%                          | verified floors pass after upstream coverage commits (77 tests, stmts 97.9%/branch ~90.8% services-portfolio); no code change needed this loop                                                                                                                                            | passing  |
| 2026-12-02 | 1f21cc3 | portfolio branch 93.59% → 96.05%, stmts 98.94% → 99.47%  | +2 siteData.spec.ts tests covering normalization edge branches (absent optional sections, non-record documents/basics); almost-apply api.spec.ts added earlier (f094001, 11 tests - workspace has no coverage gate)                                                                       | improved |
| 2026-12-17 | 0b63d53 | portfolio branch 96.05% → 93.92% global (floor 90, pass) | re-ran portfolio jest --coverage: 23 suites/96 tests green, stmts 98.45 / branch 93.92 / funcs 100 / lines 99.37 - global branch dipped vs last log but stays above floor; per-file hotspots remain siteData.ts branch 81.48 and skills.ts 92.85 (global floor is what the gate enforces) | passing  |
