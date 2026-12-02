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

**Always zero.** Every loop must verify `check:dead` reports 0 issues and
fix any findings — dead code is never accepted as a new baseline.

## Integrity rules

- Don't add knip `ignore`/`entry` entries to silence real dead code —
  config changes are reviewed gate changes.
- Legitimate framework-implied entries (WXT entrypoints, Vite HTML inputs)
  belong in `knip.json` config, documented — not per-file suppressions.

## Environment

Local.

## Loop log

| Date       | HEAD    | Metric before→after | Change                                                                | Outcome    |
| ---------- | ------- | ------------------- | --------------------------------------------------------------------- | ---------- |
| 2026-12-02 | 2b1f445 | 0 knip issues       | `check:dead` clean — at ceiling (always-zero target met), verify only | at-ceiling |
