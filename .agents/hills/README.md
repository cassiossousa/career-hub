# Hills — agent-maintained metrics registry

A **hill** is a measurable property of this repo with a fitness command, a
baseline, a target, and integrity rules. Hill-climbing = raise the metric
without gaming the measurement. This directory is the registry; the
`hill-climb` skill (`.agents/skills/hill-climb/SKILL.md`) is the primary
writer.

## Ownership

- Maintained by agents and humans. The **context scout never writes here** —
  its only write scope is `.agents/context/**`. Do not move these files into
  `.agents/context/`.
- `.agents/context/index.md` links here for discoverability, but that file is
  scout-owned; the durable pointer lives in the root `AGENTS.md`.

## Per-hill file contract

Each `*.md` hill file (except `index.md`/`README.md`/`baseline-*.md`) carries:

- Header fields: `hill:`, `area:`, `last-measured:` (HEAD SHA + date).
- **Baseline** — the measured numbers and how they were produced.
- **Fitness command** — the deterministic command that produces the metric.
- **Target** — the value that counts as "climbed" (gate floor or aspirational).
- **Integrity rules** — what must never be edited to make the metric pass.
- **Environment** — prerequisites (browsers, Docker, sibling repo) or `local`.
- **Loop log** — append-only entries: `date | HEAD SHA | metric before→after |
  change | outcome` (`improved`, `at-ceiling`, `attempt-failed`, `needs-env`).

`index.md` is the summary table across all hills; keep it in sync with the
per-hill files after every loop.

## Loop-run documentation

**Every loop run is documented.** Each invocation of the `hill-climb`
skill produces one file in `.agents/hills/loops/` named
`YYYY-MM-DD-<short-slug>.md` containing: the hills attempted (or all, when
unscoped), per-hill metric before→after, changes made (commit SHAs),
outcomes, skipped/`needs-env` hills with reasons, and any self-improvement
made to the registry itself (fixed fitness commands, new integrity rules,
corrected baselines). Per-hill Loop log entries stay in the hill files;
the loop file is the run-level narrative that ties them together.

## Global integrity rules

These apply to every hill. Violating them is worse than not climbing:

- **Never weaken a gate to pass.** Thresholds, ratchets, budgets, ignore
  lists, and floors are reviewed gate changes: jest `coverageThreshold`,
  `.bundle-baseline.json` (`--update-baseline`), `--js-limit-kb`, jscpd
  `--ignore` paths, knip config, Playwright snapshot updates, mutation
  break-score floors. Changing any of them requires explicit user approval
  and must be called out in the PR.
- **Never add hollow checks.** MSW handlers must mirror real API behavior;
  specs must assert behavior/state, not mock configuration (see
  `test-falsification` skill).
- **No type escapes.** No `any`, `as` casts to silence errors, `!`
  non-null assertions, or `@ts-ignore` — narrow at boundaries instead.
- **One commit per hill.** A loop may touch several hills but each hill's
  changes land in their own conventional commit.
- **Revert failed attempts.** If an improvement fails its gates, revert it
  and log `attempt-failed` — do not force it through.

## Running a loop

Invoke the `hill-climb` skill. One invocation = one loop per registered hill:
measure → at most one bounded improvement → record. Hills whose environment
is missing are logged `needs-env` and skipped, not failed.
