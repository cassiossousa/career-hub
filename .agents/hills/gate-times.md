---
hill: gate-times
area: repo-wide gates & hooks
last-measured: 2026-12-02 @ baseline-2026-12-02
---

# Gate & hook execution times

## Baseline (2026-12-02)

Not yet measured - first loop establishes the numbers. Known anchors:
`npm run build` ~13 s; `check-duplicate-code` (jscpd) ~10 s;
`check-dead-code` (knip) ~20 s; `check-api-contract --workspace job-tracker`
~15 s (needs sibling checkout); portfolio Jest coverage run ~54 s;
`verify-push` (pre-push orchestrator `scripts/pre-push/pre-push-check.mjs`)
targets <10 s parallel; `verify-all` is the full CI-equivalent chain;
lint-staged pre-commit runs oxlint+biome+prettier+secretlint on staged
files only.

## Fitness command

```bash
time npm run verify-all
time npm run verify-push          # pre-push orchestrator
time npm run check-fast          # oxlint + biome (largest lint chunk)
# pre-commit path: stage a representative file set and time lint-staged
```

Use `time` (or PowerShell `Measure-Command`) on a quiet machine; record
wall-clock per gate, not just totals - the slowest step is the hill.

## Target

**Decrease every loop.** Each pass must shave measurable time off at
least one gate or hook - via real optimization only: parallelism,
caching, scoping checks to changed files, cheaper algorithms, dropping
redundant work. Record per-gate before→after in the loop log.

## Integrity rules

- NEVER speed up a gate by removing, skipping, weakening, or
  short-circuiting checks - that is gate-weakening, instant rejection.
  Speed must come from doing the same verification cheaper.
- `verify-all` must remain CI-equivalent; `verify-push` must remain a
  strict subset-or-equal of what CI enforces. Pre-push may stay faster
  than `verify-all` by design (typed ESLint/Jest/builds live in
  `verify-all`/CI) - don't "fix" that boundary.
- Jest `--runInBand` in coverage gates is deliberate (Windows flake
  avoidance); don't re-parallelize spec files to save seconds.
- Windows .cmd spawn overhead is why `pre-push-check.mjs` spawns
  `node <bin>` directly - keep that pattern when adding orchestrated
  steps.

## Environment

Local. Docker/CI runners will have different absolute numbers - compare
same-machine runs only.

## Loop log

| Date       | HEAD    | Metric before→after | Change                                                                                                                 | Outcome  |
| ---------- | ------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------- |
| 2026-12-02 | 2b1f445 | first measurement   | career-hub `verify:push` timed this loop; backend `verify_all.py` = 482.9s (18 steps, coverage suite 218.9s dominates) | measured |
