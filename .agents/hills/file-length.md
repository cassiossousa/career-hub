---
hill: file-length
area: apps/job-tracker mocks (measurement hill)
last-measured: 0b63d53 @ 2026-12-17
---

# File-length hotspot

## Baseline (2026-12-02)

Largest non-generated files: `apps/job-tracker/src/mocks/handlers.ts`
1,911 ln, `apps/job-tracker/src/mocks/data.ts` 1,844 ln.
`src/services/api/generated/openapi.ts` is 8,446 ln but generated/exempt.
The backend enforces a 250-physical-line module cap (pylint
`too-many-lines`); the frontend caps non-test files at 400 physical
lines via ESLint `max-lines` (`eslint.config.ts`) - spec/test/e2e
exempt.

## Fitness command

```bash
# no dedicated script - measure with:
wc -l apps/job-tracker/src/mocks/*.ts
# or an AST/line scan; jscpd-style tools don't measure length
```

## Target

**Tentatively reduce at every loop - GLOBALLY.** The metric is total
lines of code across the repo's apps/packages (excluding generated and
vendored files). Each pass must attempt one bounded change that reduces
the GLOBAL count - dead-code removal, dedup via shared helpers,
collapsing verbose-but-equivalent code - never per-file or per-subfolder
gaming (splitting one file into three does not reduce the global count
and does not count). If no safe global reduction exists, record
`at-ceiling` with the reason. No non-generated file over ~2,000 ln
without a documented exemption; ideally split `handlers.ts`/`data.ts` by
domain (handlers are already route-grouped; data could split per feature
fixture). Decide whether a real length gate is worth adding - that is a
user/gate-change decision, not an agent default.

## Integrity rules

- Splitting files does NOT count - only net global line reduction.
- Don't split files artificially to hit a number - splits must follow
  domain boundaries (per-feature fixtures, per-resource handlers).
- `check-api-mocks` requires every call site to have a handler - moving
  handlers between files must preserve the exports the checker scans.
- Generated files (`services/api/generated/**`) are exempt by convention.

## Environment

Local.

## Loop log

| Date       | HEAD    | Metric before→after             | Change                                                                                                                                                                                                                                                                                                                                                                                                                          | Outcome          |
| ---------- | ------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 2026-12-02 | 2b1f445 | 39,617 global non-generated LOC | first global measurement (apps/_/src + packages/_/src + scripts, excl. generated/); hotspots unchanged: mocks/handlers.ts 1,911 ln, mocks/data.ts 1,844 ln                                                                                                                                                                                                                                                                      | measured         |
| 2026-12-06 | 1716241 | 27,163 -> 27,123 global LOC     | re-measured with tracked non-generated files under apps/+packages/+scripts/+orchestrators/ (handlers.ts/data.ts already split into mock*.ts + seeds/); added `jobSeed()` factory to seeds/seedShared.ts collapsing per-fixture `createdAt`/`closedAt`/`tags` boilerplate across jobsBatch1-3 (639 vs 679 ln in touched files, net -40)                                                                                          | improved         |
| 2026-12-17 | 0b63d53 | -1 global LOC (shared count)    | FactsForm moved onto the shared row-editor save flow (app/saveFlow.ts), deleting its private persistFactChanges state machine - net -1 line repo-wide under the component-reuse count (83,074 -> 83,073); broader src-only recount (apps+packages, non-spec, excl. mocks/testkit/e2e/locales) = 33,964 ln - up vs 27,123 baseline because feature growth (resume unification etc.) outpaced dedup; mocks hotspots already split | improved (small) |
