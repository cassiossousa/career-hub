---
hill: lighthouse
area: apps/professional-portfolio
last-measured: 2026-11-23 (stale, pre-refactor)
---

# Lighthouse / Core Web Vitals

## Baseline (STALE — 2026-11-23, pre API+snapshot refactor)

perf 0.83, a11y 0.98, best-practices 1.00, CLS 0.051, LCP 2.0 s,
TBT 640 ms. Floors (`lighthouserc.json`): performance ≥0.75,
accessibility ≥0.9, best-practices ≥0.9, CLS ≤0.1.

## Fitness command

```bash
npm run check:lighthouse   # needs production build + Chromium (~1–2 min)
```

## Target

Hold floors with margin; aspirationally improve LCP/TBT — the single
133 kB-gz chunk and inlined snapshot JSONs are the obvious levers
(coordinate with `bundle-budget` hill; one commit per hill).

## Integrity rules

- Single-run Lighthouse variance is high — evaluate on N-run median, not
  one run; never tune to a lucky run.
- Thresholds in `lighthouserc.json` are the ratchet — never lowered to
  pass.
- Reuses the Playwright Chromium binary when present
  (`scripts/playwright-chromium.mjs`).

## Environment

Local with Chromium (chromium-1255 present) + `npm run build`.

## Loop log

| Date       | HEAD    | Metric before→after | Change                                                                                           | Outcome  |
| ---------- | ------- | ------------------- | ------------------------------------------------------------------------------------------------ | -------- |
| 2026-12-02 | 2b1f445 | not run             | deferred — dedicated run needed (build + Chromium, N-run median); last report stale (2026-11-23) | deferred |
