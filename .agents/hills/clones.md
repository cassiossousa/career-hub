---
hill: clones
area: repo-wide
last-measured: 2026-12-02 @ baseline-2026-12-02
---

# Duplication (jscpd)

## Baseline (2026-12-02)

0 clones / 44,108 lines scanned. Scope: `apps/*/src`, `apps/*/e2e`,
`apps/*/scripts`, `apps/almost-apply/src`, `packages/ui`, `packages/i18n`,
`scripts/` — duplicated blocks ≥5 lines/40 tokens fail.

## Fitness command

```bash
npm run check:clones   # ~10 s
```

## Target

Stay at 0. Any new clone is a regression to fix, not a baseline to accept.

## Integrity rules

- NEVER add `--ignore` paths to make a clone pass — the ignore list
  (generated `services/api/generated/**`, `data/portfolio.snapshot.*.json`)
  is a reviewed gate change requiring user approval.
- Shared test fixtures/helpers are the sanctioned dedup mechanism (e.g.
  `src/test/portfolioSiteDataMock.ts` exists precisely because jscpd fails
  on re-inlined factories).

## Environment

Local.

## Loop log

| Date       | HEAD    | Metric before→after   | Change                                                                      | Outcome    |
| ---------- | ------- | --------------------- | --------------------------------------------------------------------------- | ---------- |
| 2026-12-02 | 2b1f445 | 0 clones (44k+ lines) | `check:clones` + pylint duplicate-code both clean — at ceiling, verify only | at-ceiling |
