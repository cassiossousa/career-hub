---
hill: gate-efficacy
area: repo-wide gates (vendored dev-standards + repo-local scripts + hooks + consumed ESLint rules)
last-measured: ef596f1 @ 2026-12-27
---

# Hill: gate efficacy

Every enforcement surface does what the docs claim: wired into a reachable
tier, carrying falsification coverage, and documented. The metric is the
count of inventory rows that violate that contract.

## Baseline (2026-12-11 study)

Measured by `node scripts/gate-inventory.mjs` plus manual adjudication of
each non-`ok` row (helpers, exempt-by-category manual tools, and data
modules are not gates). Full evidence: `docs/tooling-effectiveness.md` §14.

- Inventory rows: ~95 script files across `scripts/`, `orchestrators/`,
  `apps/*/scripts/`; dev-standards `gates/` mirrors the same set upstream.
- Wired gates missing falsification specs found and fixed this loop:
  `check-visual-baseline-drift` (CI PR gate), `sync-slot-rules` (pre-push
  contract gate). `sync-api-contract --check` gained `--app-root` but its
  spec still needs the openapi-typescript codegen - deferred.
- Residual NO-SPEC rows are all adjudicated non-gates: `tree-rules/*`
  data modules (covered via `check-tree`), exempt-by-category manual
  tools (`run-runtime-audit`, `update-visual-baselines`, `run-memlab-check`),
  and shared libs/helpers.
- Unenforced-by-design doc rules (no mechanical gate exists): prop-drilling
  > 6 props, single-use helpers, new-gate spec existence.

## Fitness command

```sh
node scripts/gate-inventory.mjs
```

Regenerates the full inventory table (file, script name, spec coverage,
wiring surface, verdict). Deterministic: filesystem + config reads only.

## Target

Every row that is a real gate (not a helper/lib/data module/exempt manual
tool) reaches verdict `ok`: wired AND spec-covered AND documented. Each
loop should drive `NO-SPEC`-on-a-real-gate and `orphan`-on-a-real-gate
counts to zero and keep them there; `spec-unwired` rows are reviewed for
helper-vs-gate misclassification.

## Integrity rules

- **Never weaken a gate to make the inventory green.** Adding a spec must
  exercise real detection (pass case + falsification case); exempting a
  file requires the AGENTS.md exempt-by-category criteria, not convenience.
- **The reporter is not a gate.** `gate-inventory.mjs` exits 0 always;
  do not wire it into verify suites as a pass/fail check.
- **Vendored files stay canonical.** Spec/wiring fixes for vendored gates
  land in dev-standards first, then submodule bump + `standards:sync`.
- **Fixture flags are the sanctioned testability path.** `--root`,
  `--app-root`, `--api-repo`, `--from` exist so gates can be falsified
  without touching the real tree; prefer extending them over mocking.

## Environment

`local` - filesystem + git-config reads only; no network, browsers, or
sibling repos required for the inventory itself.

## Loop log

| date       | HEAD SHA | metric before→after                            | change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | outcome  |
| ---------- | -------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 2026-12-11 | a2ba33a  | 2 real gates NO-SPEC → 0                       | visual-baseline-drift + sync-slot-rules specs; --app-root flags                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | improved |
| 2026-12-17 | d837ad7  | real-gate violations 0→0; spec paths canonical | gate-inventory walk skips dot-dirs/node_modules/coverage/dist (stryker sandboxes no longer credited); falsification spec added                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | improved |
| 2026-12-21 | 7bfd65f  | real-gate violations 0→0 (measure-only)        | re-ran `node scripts/gate-inventory.mjs` (ok=37, NO-SPEC=7, spec-unwired=31, orphan=18); spot-adjudicated residuals: tree-rules/* are data modules consumed by spec'd check-tree, check-mutation-floor is a lib invoked by wired check-mutation-diff, verify-all-formatting is a lib imported by verify-all, run-runtime-audit/update-visual-baselines are exempt-by-category manual tools - no real gate violates the contract. Hill is at ceiling: plateau, flag for design review (candidate: make gate-inventory emit an adjudicated-residuals report so future loops skip manual re-adjudication) | plateau  |
| 2026-12-22 | 4219d2f  | real-gate violations 0→0 (measure-only)        | re-ran `node scripts/gate-inventory.mjs` (ok=37, NO-SPEC=7, spec-unwired=31, orphan=18 - identical to 2026-12-21); residuals already adjudicated non-gates; plateau holds, design-review flag from last loop still open                                                                                                                                                                                                                                                                                                                                                                                | plateau  |
| 2026-12-27 | ef596f1  | real-gate violations 0→0 (measure-only)        | re-ran `node scripts/gate-inventory.mjs` (ok=38, NO-SPEC=7, spec-unwired=31, orphan=20); spot-adjudicated deltas: +1 ok is `check-ui-boundaries` (new gate landed spec-covered via #128); +2 orphans are `scripts/new-code/*` AST helpers consumed by wired gates - libs, not gates. NO-SPEC rows unchanged (5 tree-rules data modules + 2 exempt manual tools). Plateau holds; design-review flag still open                                                                                                                                                                                          | plateau  |
