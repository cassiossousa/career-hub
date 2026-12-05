---
area: monorepo
paths: package.json scripts/ .github/ docs/ .agents/ .devin/
last-reviewed: 3cecf3f791283e708716e5f11ccdf568f125afda
---

# Monorepo root

## What this is

npm workspaces (`apps/*`, `packages/*` - five workspaces: three apps incl. the `apps/almost-apply` browser extension added in `3f56e08`, plus `packages/ui` and `packages/i18n`, the latter extracted from ui in the working tree), Node >= 22.12 (`.nvmrc` = 24), npm 11.x (`packageManager` field). Root `package.json` scripts orchestrate every gate; each workspace declares only the deps its own build/tests touch. The sibling repo `job-tracker-api` is the backend - the frontends consume its committed `openapi.json` via codegen (job-tracker) or hand-typed fetches (portfolio).

Root script orchestration is split across `orchestrators/script-plan-definitions.mjs` (job plans), `orchestrators/script-orchestrator.mjs` (child-process runner and concurrency limits), and `orchestrators/script-plan-scheduler.mjs` (dependency validation and scheduling). Suites remain sequential by default; `--parallel` opts into bounded scheduling with a hard concurrency cap. Plans declare prerequisites, so dependent work waits for its inputs without blocking unrelated jobs; bundle checks wait for builds, diff-coverage waits for coverage jobs, and Almost Apply E2E waits only for its build. `scripts/verify-step-runner.mjs` cascades parallel and keep-going flags only to approved nested fan-outs, and CI opts into parallel mode for verification, mutation checks, and E2E. Jobs time out after two minutes by default; `test-scripts` and `test-coverage` receive ten minutes. Pre-push file checks are grouped by repository/app/package scope and report timing and scope per partial; repo-wide gates run under the same parallel runner. `check-script-orchestration` rejects unapproved direct script-process orchestration and shell-chained `verify:*` package scripts.

## Gate tiers (order matters)

- **Pre-commit** `.husky/pre-commit` → `npx lint-staged`: oxlint + biome + prettier --write + secretlint on staged files, chunked for Windows cmd limits. Typed ESLint deliberately excluded (~30s) - enforced by `npm run check-lint`/CI.
- **Pre-push** `.husky/pre-push` → `npm run verify-pre-push` → `scripts/pre-push-check.mjs`: a <10s parallel orchestrator (spawns `node <bin>` directly to dodge Windows .cmd overhead) running file-scoped lint-staged-style checks in check mode plus repo-wide invariant gates vs the upstream merge-base. The full `verify-push` script still exists but is superseded for the hook; typed ESLint, Jest, builds, audits stay in `verify-all`/CI.
- **CI** (`.github/workflows/ci.yml`): `verify-all` on every push/PR + PR-scoped `check-mutation-diff`/`check-visual-baseline` + dedicated `e2e` job (Playwright container `mcr.microsoft.com/playwright:v1.65.1-noble`). On green `main` runs, `npm run check-package-vercel` emits Vercel Build Output API artifacts.
- **Manual deep** `npm run check-audit-runtime` → `apps/professional-portfolio/scripts/run-runtime-audit.mjs`: portfolio-only runtime checks (arch spec → Playwright smoke/WCAG/resilience/visual → memlab leak check → Lighthouse budgets).

`verify-all` additionally enforces `check-bundle-budget` (gzip budgets + `.bundle-baseline.json` delta ratchet), `check-duplicate-code` (jscpd), `check-case-sensitivity` (git-index vs disk casing), `check-api-mocks`, `check-mock-contract`, `check-translation-usage` (`scripts/i18n/check-translation-usage.mjs` - AST-based dead-key gate: an `en.ts` dictionary leaf nothing consumes fails in either app; locale parity the other direction stays with `dictionaries.spec.ts`), `check-lint-suppressions` (`scripts/check-lint-suppressions.mjs` - hard-fails on ANY new `eslint-disable`/`@ts-ignore`/`@ts-expect-error`/`biome-ignore`/`prettier-ignore`/`oxlint-disable` comment in `apps/*/src`, `apps/*/e2e`, `packages/*`, `scripts`; no baseline - fix the code, vendored/generated paths allowlisted; spec coverage in `check-lint-suppressions.spec.mjs` via shared `scripts/spec-helpers.mjs`), `check-production-dependencies` (prod deps), `check-new-code-tests` (`scripts/new-code/check-new-code-tests.mjs` - diff-scoped gate: every changed `src/`/`scripts/` target needs a spec with real assertions, proven by stem match OR transitive import reachability via `scripts/checkNewCodeImports.mjs`; `.regression-gate-allowlist.json` entries can be scoped to test mapping or diff coverage so an exception for one regression gate does not implicitly exempt the other), `check-diff-coverage` (`scripts/check-diff-coverage.mjs` - patch coverage: every changed executable line must have hits in jest `coverage-final.json` or the `node --test` V8 artifacts, floor 100%), and per-workspace Jest coverage behind single package-wide `global` floors. The same suppressions + clones checks also run in `verify-push`/pre-push.

Two scripts look like gates but aren't: `check-supply-chain` (audits package-lock tarballs - registry+integrity only, manual/on-demand) and `analyze-bundle` (source-map-explorer bundle forensics). `test-changed` (`scripts/test-changed.mjs`) is a dev-loop accelerator (`jest --findRelatedTests` over working-tree changes, falls back to full suite past 100 changed files per workspace) - never wire it into gates.

Falsification specs for root `scripts/*.mjs` gates live in two places: `apps/job-tracker/src/test/` (e.g. `checkContent.spec.ts`, `checkSupplyChain.spec.ts`) via the `scriptGate.ts`/`repoRoot.ts`/`gitRepoFixture.ts` helpers that build temp fixture repos, and colocated `scripts/*.spec.mjs` run under `node --test` via `scripts/run-scripts-coverage.mjs` (`npm run check-scripts` - wraps the suite in `NODE_V8_COVERAGE=coverage/v8-scripts` so spawned gate scripts are measured too; strips `NODE_TEST_CONTEXT`/`NODE_TEST_WORKER_ID` for nested runs, supports `--root` for fixtures). `check-diff-coverage` consumes those V8 artifacts alongside the jest `coverage-final.json` files. New root-script gates should get a spec in one of those styles.

## Cross-workspace rules worth remembering

- `@/` alias must stay in sync three ways per app: tsconfig `paths` → `vite-tsconfig-paths` → Jest `moduleNameMapper`.
- Workspace deps on `@career-hub/ui` and `@career-hub/i18n` pin exact `0.0.1`; root-provided test tooling (jest, ts-jest, jest-environment-jsdom) is NOT redeclared in workspaces.
- TypeScript is 6.0.3 - the last JS-API release (7.x is the native port and breaks typescript-eslint/ts-jest/openapi-typescript). Consequences: `@types/*` packages are NOT auto-included, so tsconfigs needing node/jest globals declare explicit `types` (packages/ui, packages/i18n do); all five jest configs run ts-jest with `diagnostics: false` because TS6 requires an explicit `rootDir` for its per-file program (TS5011) - `tsc -b` remains the type gate for specs.
- npm nests `@mui/material` once per workspace (almost-apply is on React 19, siblings on 18), so `apps/professional-portfolio` and `apps/job-tracker` vite configs set `resolve.dedupe: ['@mui/material']` - without it each app bundle ships MUI twice.
- jscpd scans `apps/*/src`, `apps/*/e2e`, `apps/*/scripts`, `apps/almost-apply/src`, `packages/ui`, `packages/i18n`, and `scripts/` - duplicated blocks ≥5 lines/40 tokens fail `check-duplicate-code`. For almost-apply only `src/` is in scope; `entrypoints/` shells are exempt by convention (same as app `index.html` elsewhere).
- WXT generates `apps/almost-apply/.wxt/` and `.output/` - gitignored and covered by root `.prettierignore` (`**/.wxt/`, `**/.output/`) plus ESLint ignores; knip entry is `entrypoints/**`.
- Every closed string vocabulary has ONE canonical `as const` array (`check-vocabularyulary`, AST-based) - unions, zod enums, option lists, i18n Records all derive from it.
- Raw `localStorage`/`sessionStorage` is banned outside each app's `src/app/storage.ts` (ESLint `no-restricted-syntax`).
- ESLint runs on v10 (`eslint@10.15.0`): `eslint-plugin-jsx-a11y` still caps its `eslint` peer at `^9` upstream, so root `package.json` `overrides` pins it to `$eslint`. Do not drop that override - peer resolution breaks; re-verify lint after plugin upgrades.
- External data (`fetch().json()`, frontmatter) must be narrowed with runtime type guards - never `as` casts.
- The `eslint-plugin-playwright` block in `eslint.config.ts` sets `playwright/expect-expect` with an explicit `assertFunctionNames` list (`expectMainLandmarks`, `expectNoHorizontalOverflow`, `expectSkipLinkFocusesMain`, `expectDashboard`) plus `playwright/no-skipped-test` as warn with `allowConditional.skip` (committed in `f22cc99`, for platform-gated visual baselines) - custom e2e assertion helpers must be registered there or specs fail lint.

## Content & deploy topology

- The portfolio's content pipeline moved off repo-root MDX (`content/`, `sync:projects`, `check-content.mjs` all deleted): `scripts/export-portfolio-snapshot.mjs` fetches `GET /api/portfolio/site` + `GET /api/github/projects` from job-tracker-api and writes `apps/professional-portfolio/src/data/portfolio.snapshot.<locale>.json` (`{locale, generatedAt, document, projects}`); `--check` diffs content ignoring `generatedAt` (manual/CI-optional, needs the API reachable). The script exports `assertCleanUnicode` and rejects mojibake/replacement chars in fetched documents/projects before writing (utf8), and only runs `main()` when invoked directly (`import.meta.url` guard).
- Deploys are per-app Vercel projects (Root Directory = `apps/<app>`), auto-deploy on `main`. `package-vercel` builds `.vercel/output` artifacts for manual `vercel deploy --prebuilt`.
- Protection is asymmetric: portfolio MUST stay public; job-tracker prod defaults to MSW demo mode and live mode is only safe behind Vercel Authentication on ALL deployments.

## Agent tooling (.agents/, .devin/)

- Skills: `.agents/skills/<name>/SKILL.md` (only place skills may live). Current: `clean-frontend-change`, `test-falsification`, `ui-ux-guidelines`, `multi-part-change` (mirrored byte-identically in job-tracker-api - edit both copies together), `context-scout`, `hill-climb` (one measure→improve→record loop per hill in `.agents/hills/`), plus four GitHub-writing skills (`pr-description-writing`, `pr-thread-replies`, `pr-review-lens`, `code-comment-style`) - the writing skills and the `pr-writer` subagent are ALSO mirrored byte-identically in job-tracker-api's `.agents/` and govern GitHub-facing prose only; nothing they produce is published without explicit user approval. `pr-thread-replies` needs `template.html` colocated next to its SKILL.md.
- Subagent profiles: `.agents/agents/<name>.md`; `name:` frontmatter sets the profile id (files may be uppercase, e.g. `SCOUT.md` → id `scout`).
- Context store: `.agents/context/` - see `index.md`. `.runtime/` inside it is gitignored session state.
- Hills registry: `.agents/hills/` - agent/human-maintained metrics registry (baselines, fitness commands, loop logs in `loops/`); the scout NEVER writes there. Mirrored in job-tracker-api's own `.agents/hills/`. Loop-2 pruned the pure gate-echo hills (bundle-budget, ts-strictness, clones, dead-code, api-contract, lighthouse) and added `job-board-drivers` (one new validated board driver per loop). The `hill-climb` skill requires `npm run verify-all` after a full no-slug run and `verify-push` minimum for single-hill runs.
- Hooks: `.devin/hooks.v1.json` registers `scripts/context-hook.mjs` for SessionStart/PostCompaction/UserPromptSubmit/PostToolUse/Stop/SessionEnd. A global dispatcher at `%APPDATA%/devin/hooks/context-hook.mjs` (registered in `%APPDATA%/devin/config.json`) delegates to the repo script with `DEVIN_CONTEXT_HOOK=global`; the repo script self-disables when it detects the global config, preventing double injection. Hook scripts must stay silent-and-fast: any failure exits 0.
- `.devin/config.local.json` is gitignored local permission allow-lists - never commit real secrets there either.
- Commit hygiene: `.husky/commit-msg` → `commitlint --edit` (`commitlint.config.mjs`, conventional config) rejects non-conventional commit messages; `@commitlint/*` devDeps pinned.

## Pointers

- `docs/tooling-effectiveness.md` - living audit of whether each gate earns its runtime.
- `CONTRIBUTING.md` - human setup/PR conventions.
- Rationale for gates lives in the app AGENTS.md files and this audit doc - don't duplicate it here.
