# Loop 2026-12-21 - registry prune (filler-hill audit)

Scope: audit of ALL registered hills against their loop logs; remove hills
that only re-measured noise, duplicated a gate-enforced metric, or never
produced a real change. User-approved cut bar: "strict + measure-only".
This is a registry-maintenance pass, not a climb - no fitness commands
were re-run; the loop logs are the evidence.

## Removed

| Hill                 | Evidence                                                                                                                                                                                                | Why it was filler                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test-coverage`      | floors are Jest `coverageThreshold` gates; 2026-12-17 loop only re-measured (branch 96.05→93.92%, still passing)                                                                                        | gate echo - the gate already enforces the floor; "increase every loop" produced re-measurement, not direction. Stryker break-scores stay enforced inside `verify-all` |
| `a11y-e2e`           | standing rule ">=1 WCAG guideline per loop" is the same duty as `ui-ux-guidelines` ">=1 rule per loop"; 2026-12-11 (WCAG 2.5.1/2.5.7) and 2026-12-17 (4.1.2 / §9.3) changes were credited to BOTH hills | duplicated accounting; Playwright/axe green is already gate-enforced. Visual-baseline rule inlined into `ui-ux-guidelines.md`                                         |
| `almost-apply-tests` | target achieved: 28 suites / 228 tests covering fill/, boards/, api/, messaging/, ui/; 2026-12-17 outcome `measured`                                                                                    | nothing left to climb - the only open item (coverage floor) is a user gate-change decision                                                                            |
| `file-length`        | "wins": -40, -1, +13/-12 global-LOC churn; broader recount showed LOC grew with features                                                                                                                | metric measured noise - per-file length is gated (ESLint `max-lines` 400); global LOC is not a maintainability signal                                                 |
| `gate-times`         | 2 loops, both `measured`; zero optimizations ever attempted                                                                                                                                             | pure measurement hill that never improved anything                                                                                                                    |

## Kept (documented real impact)

- `component-reuse` - landed real dedup (saveFlow generalization,
  `useRowsSaveSubmit`, apiFetch `jsonWriter` factory).
- `job-board-drivers` - +3 real board drivers with `runBoundedFill` e2e.
- `gate-efficacy` - found and fixed 2 unwired gates + spec gaps;
  `gate-inventory.mjs` is a genuine audit tool.
- `ui-ux-guidelines` - real fixes (!important violation, empty-state
  audit) + evidence-cited rule tightenings; now sole owner of the
  WCAG-rule adoption duty.
- `neighbors-as-good-examples` - user elected to keep; `.agents/exemplars/`
  registry untouched.

## Registry changes

- Deleted the 5 hill files; `index.md` rows removed + `Removed
2026-12-21` tombstones added with reasons.
- `ui-ux-guidelines.md` integrity rules: inlined the visual-baseline
  same-PR / `no-visual-change` rule previously referenced via the
  `a11y-e2e` hill.
- `docs/tooling-effectiveness.md`: D7 note reworded (hills pruned, gates
  unchanged).
- `loops/` history and `baseline-2026-12-02.md` kept as archive.

## Outcome

Registry: 10 → 5 hills. Every remaining hill has at least one loop log
entry showing a real code or gate-quality change.
