---
hill: ts-strictness
area: apps/professional-portfolio (alignment with job-tracker)
last-measured: 2026-11-23 audit (inferred ~36 errors)
---

# TypeScript strictness alignment

## Baseline

Portfolio tsconfig lacks `noUncheckedIndexedAccess` and
`exactOptionalPropertyTypes` — job-tracker has the repo's strictest
config (both flags + `noUnusedLocals`/`noUnusedParameters`). Alignment
pending per `docs/tooling-effectiveness.md`; ~36 errors documented in the
2026-11-23 audit (inferred, needs re-measure).

Caveat: all jest configs run ts-jest `diagnostics:false` (TS6 per-file
program requirement) — `tsc -b` is the only type gate for specs too.

## Fitness command

```bash
# measure: enable flags in apps/professional-portfolio/tsconfig.json, then
npx tsc -b apps/professional-portfolio
```

## Target

0 errors under `noUncheckedIndexedAccess` +
`exactOptionalPropertyTypes` (match job-tracker's flag set where the code
shape allows); flags stay enabled permanently once green.

## Integrity rules

- NEVER silence with `!`, `as`, `@ts-ignore`, or `@ts-expect-error` —
  banned by lint and by repo rules; narrow with guards/`undefined`
  handling instead.
- Don't weaken the flags partially to claim the hill — either the full
  flag set passes or the attempt is logged `attempt-failed` and reverted.
- Exact-optional fixes must not change runtime semantics (e.g. don't
  start emitting `key: undefined` where the API treats absent ≠ undefined).

## Environment

Local — `tsc -b` incremental ~30–60 s.

## Loop log

| Date       | HEAD    | Metric before→after       | Change                                                                                                                                                   | Outcome |
| ---------- | ------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 2026-12-02 | 2b1f445 | ~36 documented errors → 0 | enabled `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` in portfolio tsconfig; fixed 9 spec errors via narrowing (no `!`/`as`); `tsc -b` clean | climbed |
