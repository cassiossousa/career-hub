---
name: hill-climb
description: Run one hill-climbing loop across every registered hill in .agents/hills/ — measure each fitness function, attempt one bounded improvement per hill, and record the result. Use for periodic repo-wide metric improvement passes.
argument-hint: '[hill-slug]'
---

# Hill-Climb Loop

One invocation = **one loop per registered hill**: measure → at most one
bounded improvement → record. The registry lives in `.agents/hills/`
(`index.md` is the table; each hill file carries baseline, fitness
command, target, integrity rules, environment needs, and an append-only
loop log). Read `.agents/hills/README.md` first — its integrity rules are
non-negotiable.

If a hill-slug argument is given, run the loop for that hill only.

## Step 1 — Inventory & skill loading

1. Read `.agents/hills/index.md` and the target hill file(s).
2. Load every skill whose description matches the work before touching
   code: `test-falsification` for coverage/test hills,
   `ui-ux-guidelines` for a11y/UI changes, `clean-frontend-change` for
   frontend edits, `multi-part-change` if a hill touches multiple
   workspaces or the API contract.

## Step 2 — Order & environment check

Process hills in this order: **failing gates → open climbable hills →
fast at-ceiling verifications → expensive/env-gated hills last**.

For each hill, verify prerequisites before running its fitness command
(Playwright Chromium for e2e/lighthouse, Docker for linux visual baselines
and `audit:deep`, sibling `job-tracker-api` checkout for
`check:api-contract`, build tooling for bundle). Missing prerequisites =
append a `needs-env` loop-log line and move on — never fake the artifact.

## Step 3 — Per-hill loop (exactly once each)

For each hill:

1. **Measure** — run the fitness command; parse the metric fresh. Never
   trust a stale baseline number.
2. **Ceiling check** — if the metric is already optimal (0 clones, 0 knip
   issues, floors exceeded with margin), record an `at-ceiling`
   verification entry. No make-work changes — EXCEPT hills whose file
   declares a standing rule (e.g. `dead-code` must always be zeroed,
   `file-length` gets a tentative reduction attempt every loop); those
   rules override the ceiling check.
3. **One improvement** — if there's a real gap, attempt ONE bounded change
   aimed at the largest measurable gap, respecting the hill's integrity
   rules and repo conventions (small diffs, falsifiable tests, runtime
   type guards, i18n dictionaries, feature isolation). One commit per
   hill, conventional-commit format.
4. **Verify** — re-run the fitness command plus the narrowest relevant
   gate (`npm run test:changed`, `check:fast`, workspace tests). An
   attempt that fails its gates gets reverted and logged
   `attempt-failed` with the reason — never forced through.
5. **Record** — append a Loop log entry to the hill file (date, HEAD SHA,
   metric before→after, change summary, outcome), update its
   `last-measured` header, and refresh its row in `index.md`.
6. **Self-improve** — if the fitness command mismeasures, is broken, or
   is needlessly slow, fix the hill file's command/notes. Gate _scripts_
   themselves are never silently edited — flag needed script fixes to the
   user instead.

## Step 4 — Finish

1. Document the run FIRST: write `.agents/hills/loops/
YYYY-MM-DD-<slug>.md` with per-hill metric before→after, commit SHAs,
   outcomes, `needs-env` skips, and registry self-improvements (see
   `.agents/hills/README.md` → "Loop-run documentation").
2. Run `npm run verify:push` before finishing; run `npm run verify:all`
   when coverage/tests changed (it subsumes most of verify:push plus
   coverage, bundle, dead-code, clones, audit).
3. Report a ≤15-line summary table: hill → metric before→after → outcome
   (`improved` / `at-ceiling` / `attempt-failed` / `needs-env`).
4. If meaningful architecture/product behavior changed, note that
   `/context-scout` should run — the scout owns `.agents/context/` and
   cannot touch `.agents/hills/`.

## Hard stops

- Never edit thresholds, ratchets, budgets, ignore lists, or floors to
  make a hill pass — those are reviewed gate changes requiring explicit
  user approval, and must be diffed visibly in the change.
- Never add hollow MSW handlers, snapshot-only tests, or assertions that
  test mock configuration.
- Never use `any`, `as`, `!`, or `@ts-ignore` to silence type errors.
- If a hill plateaus or its biggest gap needs a design decision (new
  gate, dependency, visual change), stop and ask the user — record the
  finding in the loop log instead of guessing.
