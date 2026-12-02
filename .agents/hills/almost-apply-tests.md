---
hill: almost-apply-tests
area: apps/almost-apply
last-measured: 2026-12-02 @ baseline-2026-12-02
---

# almost-apply test coverage

## Baseline (2026-12-02)

1 suite / 7 tests (`src/lib/optionsFlow.spec.ts`). Untested:
`src/lib/fillEngine.ts` (329 ln — field extraction, canonical-slot
matching EN+pt-BR, safe fill actions), `src/driver/solides.ts` (131 ln —
wizard walk, login-wall detection), `src/lib/api.ts`. No coverage floor
yet — the extension has no Jest coverage gate.

## Fitness command

```bash
npm run test --workspace almost-apply
# jest.config.cjs: testEnvironment 'node', testMatch src/**/*.spec.ts
```

## Target

`fillEngine.ts` and `solides.ts` covered by real DOM/logic specs;
never-submit invariant explicitly tested. Once coverage exists, consider
adding a floor (user decision — floors are gate changes).

## Integrity rules

- The NEVER-submit invariant is the product's core safety rule:
  `findNextButton`/`SUBMIT_LIKE`/`NEXT_LIKE` exclusions must be tested,
  and no spec may suggest clicking submit-like controls.
- `browser.*` APIs are trusted-context only — specs must mock them, never
  weaken the content-script→background routing rule.
- jsdom needed for DOM logic: jest config is `testEnvironment: 'node'` —
  use per-file `@jest-environment jsdom` docblock or extend config
  deliberately (config change = reviewed).
- Match `SLOT_PATTERNS` data-driven design — test the pattern table, not
  hardcoded selectors.

## Environment

Local — Jest only.

## Loop log

| Date | HEAD | Metric before→after | Change | Outcome |
| ---- | ---- | ------------------- | ------ | ------- |
