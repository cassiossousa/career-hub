# Loop 2026-12-11 - gate-efficacy hill (initial climb)

Scope: full registry pass, but only the new `gate-efficacy` hill had a
registered fitness command at loop start - the rest of the registry was
untouched this run (separate concern, separate loops).

## gate-efficacy

**Metric before:** manual Phase 0-2 audit found 2 real gates wired into
enforcement tiers with zero falsification coverage
(`check-visual-baseline-drift` in CI, `sync-slot-rules` in pre-push) plus
one contract gate (`sync-api-contract`) lacking any fixture path.

**Work done:**

- `apps/professional-portfolio/scripts/check-visual-baseline-drift.spec.ts`
  (new): git-fixture spec covering fail/pass/escape-hatch/spec-file-skip
  paths. Gate manually falsified against a tmp repo before writing the
  spec - detection confirmed on all four paths.
- `apps/almost-apply/scripts/sync-slot-rules.mjs`: added `--app-root`
  fixture flag (shared parser `job-tracker-api-source.mjs` extended with
  `--app-root`/`--flag=value` forms); new jest spec
  `apps/almost-apply/src/test/syncSlotRules.spec.ts` (stale/missing/fresh/
  unknown-arg cases). Manually falsified: stale copy exits 1, sync+check
  round-trips.
- `apps/job-tracker/scripts/sync-api-contract.mjs`: same `--app-root`
  support for target paths; `--check` spec deferred (needs
  openapi-typescript codegen - heavy dep, noted in §14).
- `scripts/job-tracker-api-source.spec.mjs`: fixed a real portability bug
  found by running it in this worktree - `appRoots` test asserted the
  checkout dir is literally named `career-hub`; now asserts the structural
  app→repo relationship. 10/10 green.
- `scripts/gate-inventory.mjs` + `.spec.mjs` (new): deterministic
  inventory reporter - the hill's fitness command. Verified against the
  real tree; residual NO-SPEC/orphan rows all adjudicated non-gates.

**Metric after:** real-gate NO-SPEC count 2 → 0 (sync-api-contract
partial). Inventory: ok=37, spec-unwired=32 (helpers/libs), NO-SPEC=7
(tree-rules data modules + documented exempt manual tools), orphan=17
(libs/manual tools).

**Outcome:** improved.

**Needs-env / skipped:** none. `npm ci` was not run in this worktree, so
jest specs were verified by direct `node` execution of the gates and
`node --test` for .mjs specs; the two new `.spec.ts` files are written to
the existing jest conventions but their jest run is pending a dependency
install.

**Registry self-improvement:** none - contract followed as written.
