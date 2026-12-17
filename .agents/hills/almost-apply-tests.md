---
hill: almost-apply-tests
area: apps/almost-apply
last-measured: 0b63d53 @ 2026-12-17
---

# almost-apply test coverage

## Baseline (2026-12-02) - SUPERSEDED paths

> Paths below are historical: `src/lib/*` and `src/driver/*` were
> reorganized into `src/fill/`, `src/boards/`, `src/api/`, `src/messaging/`
> and the workspace now has a full Jest project inside `verify-all`
> (`check-coverage --workspace almost-apply`) plus Stryker mutation gates
> (`stryker.core.config.mjs`, break 50). See loop log for current state.

1 suite / 7 tests (`src/lib/optionsFlow.spec.ts`). Untested:
`src/lib/fillEngine.ts` (329 ln - field extraction, canonical-slot
matching EN+pt-BR, safe fill actions), `src/driver/solides.ts` (131 ln -
wizard walk, login-wall detection), `src/lib/api.ts`. No coverage floor
yet - the extension has no Jest coverage gate.

## Fitness command

```bash
npm run check-test --workspace almost-apply
# jest.config.cjs: testEnvironment 'node', testMatch src/**/*.spec.ts
```

## Target

`fillEngine.ts` and `solides.ts` covered by real DOM/logic specs;
never-submit invariant explicitly tested. **Required:** an end-to-end
spec that simulates a mocked multi-page Sólides wizard and drives it
step-by-step through `runSolidesFill` - per-page DOM swaps on "Próximo",
per-page `aa:report` messages asserted, final `done:true` - proving the
whole fill loop, not just units. Once coverage exists, consider adding a
floor (user decision - floors are gate changes).

## Integrity rules

- The NEVER-submit invariant is the product's core safety rule:
  `findNextButton`/`SUBMIT_LIKE`/`NEXT_LIKE` exclusions must be tested,
  and no spec may suggest clicking submit-like controls.
- The submit-boundary gate (`src/lib/boundary.ts` + `runBoundedFill` +
  `claimGuard`) is deny-by-default: specs must cover the blocked paths
  (no spec, empty override, unverifiable page, forged permit) as well as
  the authorized path.
- `browser.*` APIs are trusted-context only - specs must mock them, never
  weaken the content-script→background routing rule.
- jsdom needed for DOM logic: jest config is `testEnvironment: 'node'` -
  use per-file `@jest-environment jsdom` docblock or extend config
  deliberately (config change = reviewed).
- Match `SLOT_PATTERNS` data-driven design - test the pattern table, not
  hardcoded selectors.

## Environment

Local - Jest only.

## Loop log

| Date       | HEAD    | Metric before→after                      | Change                                                                                                                                                                                                                                                                                                 | Outcome  |
| ---------- | ------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 2026-12-02 | 2b1f445 | 1 suite/7 tests → 3 suites/62 tests      | `fillEngine.spec.ts` (jsdom, slot-pattern table, safe-fill/never-submit invariants) + `solides.spec.ts` (step-by-step mocked Sólides wizard via `runSolidesFill`, per-page `aa:report`, `done:true`); added `'remuneracao'`→`salary_expectation` slot pattern                                          | climbed  |
| 2026-12-17 | 0b63d53 | 28 suites / 228 tests, all green (16.1s) | re-ran `check-test --workspace almost-apply` after board-driver + boundary-gate growth since baseline; coverage now spans fill/, boards/ (4 drivers + boundary), api/, messaging/, ui/ popup+options; no new suite needed this loop - remaining target (coverage floor) is a user gate-change decision | measured |
