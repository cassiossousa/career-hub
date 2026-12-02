---
hill: bundle-budget
area: apps build output
last-measured: 2026-12-02 @ baseline-2026-12-02
---

# Bundle & payload

## Baseline (2026-12-02)

| Workspace              | JS gzip            | CSS gzip | Budget                                | Headroom |
| ---------------------- | ------------------ | -------- | ------------------------------------- | -------- |
| professional-portfolio | 129.0 kB           | 0 kB     | 150 kB JS / 20 kB CSS + >5 kB ratchet | ~21 kB   |
| job-tracker            | 410.8 kB           | 0 kB     | 450 kB JS / 20 kB CSS                 | ~39 kB   |
| almost-apply           | WXT build, no gate | —        | —                                     | —        |

Portfolio ships ONE ~133 kB-gz chunk — no code splitting; both snapshot
JSONs inlined. Job-tracker largest chunks: generated `schemas-*.js`
97.6 kB gz, MSW `browser-*.js` 97.2 kB gz (demo bundle), MUI chunk
79.6 kB gz, index 36.2 kB gz, EntryEditors 22.8 kB gz. `.bundle-baseline.json`
ratchets: portfolio 139,987 B (2026-11-24), job-tracker 447,013 B.

## Fitness command

```bash
npm run build   # ~13 s
node scripts/audit-bundle-budget.mjs apps/professional-portfolio
node scripts/audit-bundle-budget.mjs apps/job-tracker --js-limit-kb 450
```

## Target

**Reduce the bundle at every loop.** Each hill-climb pass must attempt at
least one real size reduction (code splitting, lazy-loading demo/MSW
paths, dropping unused deps, tightening generated-schema imports) —
record the gzip delta even when the attempt fails. Stay under budget AND
shrink `.bundle-baseline.json` where safely possible (the ratchet only
fails on growth >5 kB; lowering it is the real climb). Aspirational:
portfolio route-level code splitting; job-tracker lazy-load MSW/demo
path or generated schemas out of the initial chunk.

## Integrity rules

- NEVER run `--update-baseline` or raise `--js-limit-kb` without explicit
  user approval — both are reviewed gate changes; always `git diff` them.
- Code splitting must not break e2e/visual baselines or the "content never
  unavailable" snapshot guarantee; lazy boundaries need Suspense fallbacks
  that preserve layout (CLS ≤0.1 Lighthouse floor).
- Don't dedupe/remove MUI twice — `resolve.dedupe` already handles the
  nested-install double-bundle; verify with `analyze:bundle` before/after.

## Environment

Local — needs `npm run build` only (~15 s loop).

## Loop log

| Date       | HEAD    | Metric before→after                            | Change                                                                                   | Outcome  |
| ---------- | ------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------- | -------- |
| 2026-12-02 | 2b1f445 | portfolio 128.9 kB gz, job-tracker 410.8 kB gz | measured only — both under budget with headroom; no bundle reduction attempted this loop | measured |
