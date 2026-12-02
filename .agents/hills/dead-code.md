---
hill: dead-code
area: repo-wide
last-measured: 2026-12-02 @ baseline-2026-12-02
---

# Dead code (knip)

## Baseline (2026-12-02)

Clean — 0 issues after the portfolio refactor cleanup. `knip` runs repo-wide
with per-workspace entry points (e.g. almost-apply `entrypoints/**`,
WXT-generated dirs ignored).

## Fitness command

```bash
npm run check:dead   # ~20 s
```

## Target

Stay at 0 unused files/exports/dependencies.

## Integrity rules

- Don't add knip `ignore`/`entry` entries to silence real dead code —
  config changes are reviewed gate changes.
- Legitimate framework-implied entries (WXT entrypoints, Vite HTML inputs)
  belong in `knip.json` config, documented — not per-file suppressions.

## Environment

Local.

## Loop log

| Date | HEAD | Metric before→after | Change | Outcome |
| ---- | ---- | ------------------- | ------ | ------- |
