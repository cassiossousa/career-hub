# Agent context - career-hub

npm workspaces monorepo for a personal career presence: a public portfolio SPA, a job-tracker SPA, a browser extension, and shared packages (`ui`, `i18n`). Backend API lives in the sibling repo `job-tracker-api` (FastAPI + Postgres). This index is NOT auto-injected (the `.devin/hooks.v1.json` lifecycle wiring was removed) - read it plus the relevant area file at session start; freshness is tracked per file via the `last-reviewed` frontmatter SHA.

## Area files

| File                  | Area                          | What it covers                                                                                                                                                     |
| --------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `monorepo.md`         | repo root                     | Gate tiers (lint-staged → verify-push → CI verify-all → audit-deep-runtime), scripts/, content pipeline, deploy topology, agent tooling (.agents/, .devin/, hooks) |
| `portfolio-app.md`    | `apps/professional-portfolio` | Public Vite+React portfolio - API content + committed snapshot fallback, i18n en/pt-BR, visual regression ritual, must stay publicly accessible                    |
| `job-tracker-app.md`  | `apps/job-tracker`            | Tracker SPA - demo/live data mode safety boundary, MSW contract, generated OpenAPI client synced from job-tracker-api                                              |
| `almost-apply-app.md` | `apps/almost-apply`           | WXT MV3 extension (Chrome+Firefox) - Sólides + Greenhouse fill drivers, never-submit invariant, extension-storage config                                           |
| `ui-package.md`       | `packages/ui`                 | `@career-hub/ui` shared component library - raw TS source contract, exports map, testkit                                                                           |
| `i18n-package.md`     | `packages/i18n`               | `@career-hub/i18n` shared i18n layer - translation provider, CLDR plural helpers, dictionary contract testkit                                                      |

## Protocol

- Before editing an area, read its file here - it captures product purpose, architecture, invariants, and pitfalls that the AGENTS.md rules don't.
- After meaningful changes, run `/hub-context-scout` (scout subagent, `.agents/agents/SCOUT.md`) or let the stop-hook nudge handle it. The scout may only write under `.agents/context/`.
- These files orient; they never replace `AGENTS.md` rules, `.agents/skills/`, or `docs/` audits. No secrets or env values belong here.
- `.agents/hills/` is the agent-maintained metrics registry (climbable hills, baselines, loop logs) - a companion to this store, NOT scout-owned; the `hill-climb` skill writes it.
