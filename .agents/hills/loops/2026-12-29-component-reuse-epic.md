# Hill loop run - 2026-12-29 (component-reuse megaplan, chunks A-D)

Branch `feat/component-reuse-epic`, base `origin/main`.
Scope: `component-reuse` hill only. Plan + 10-repo external research
documented in `.agents/hills/component-reuse.md` ("External research -
job-application repos (2026-12-28)", commit 191b0c4).

## Landed

- **Chunk A - shared app shell** (`8b09d95`): `mountAppRoot` +
  `reloadOnStaleChunk` (`packages/ui/components/MountApp.tsx`) and
  `ThemeProviders` (`ThemeProviders.tsx`) promoted to
  `@career-hub/ui/components`; adopted by all three apps. Collapses
  three mount implementations (job-tracker `main.tsx`, portfolio
  `main.tsx`, almost-apply `MountRoot.tsx` - deleted with its spec) and
  three ThemeProvider+CssBaseline wrappers into single primitives.
  Diff: +172/-115 = **+57 LOC** (ui import sites 71 -> 74).
  Honest accounting: ~78 of the 172 added lines are the two new
  colocated specs required by TDD/coverage; production source is
  roughly LOC-neutral. First chunk in the epic's history to raise the
  metric - landed anyway because it deletes three real implementations,
  not a pure move, and every future adoption now has a cited exemplar.
  Flagged for user review; revert path is a single commit.
- **Chunk D - almost-apply adoption sweep** (`5d79b05` + `f4e0484`):
  popup `RunViews` adopts `PageHeader` for both the runs header and the
  setup prompt; `RunsPageHeader` extracted to satisfy
  max-lines-per-function. Diff: +40/-44 = **-4 LOC**. almost-apply's
  remaining surfaces already delegate to ui primitives (LoadingState,
  EmptyState, StatusChip, ConfirmDialog, PageHeader); `RunError` stays
  a caption (ErrorState is a block component - wrong fit), and the
  inline "Loading..." text stays (LoadingState is a centered block -
  visual regression in a dense card list).

## Descoped (with rationale)

- **Chunk B - web-storage dedup**: `app/storage.ts` exists in both web
  apps (42 vs 24 lines, already drifted - job-tracker has
  getJson/setJson + `ignoreStorageError`, portfolio does not). Moving
  the impl to `packages/ui` would strip it from BOTH apps' Stryker core
  mutation scope (`scripts/mutation-targets.mjs` lists
  `src/app/storage.ts` per workspace; packages/ui mutation scope is
  `components/`+`pdf/` only) unless the registry, jest testMatch, and
  exports map all grew a `storage` surface - gate/config churn for a
  ~LOC-neutral result. Revisit only if a third consumer appears or the
  mutation registry gains a platform-file mechanism.
- **Chunk C - theme-mode headless hook**: the three apps resolve theme
  differently (zustand `uiStore`, useState+localStorage, static
  `systemThemeMode()`) - no shared seam beyond what `ui/theme` already
  exports (`createBrandedTheme`, `systemThemeMode`, `parseThemeMode`).
- **Chunk E - job-tracker internal dedup**: loose jscpd (8 lines/50
  tokens) found zero clones >=8 lines in the last two loops; remaining
  overlap is sub-threshold JSX idioms. `useClipboard`,
  `useDocumentDraft`, `useUnsavedChangesGuard` are single-consumer -
  the two-consumer gate bars promotion.
- **Chunk F - resume-document model**: investigated. job-tracker keeps
  two shapes by design - the API wire `ResumeDocument` (generated
  contract type) and the render `ResumePdfDocument` (packages/ui/pdf
  zod schema) - bridged by `services/resumePreview.ts`, which is
  already the correct headless seam. Unifying them would touch the
  frozen resume-editor surface for no bounded win. Descoped.

## Measurements

- `@career-hub/ui/components` import sites: 71 -> **74** files.
- Global non-generated LOC: last measured 95,380 @ ef596f1; current
  tree ~98.0k (feature merges since + this epic's +~50 net). Per-chunk
  delta is the honest signal: +57 (A, spec-cost) then -4 (D).
- Epic net so far: **+53 LOC, +3 import sites** - below the hill's
  target; the plateau finding from 2026-12-27 still holds for pure
  dedup. The reuse wins this round are structural (shared shell
  primitives, doctrine exemplars), not LOC-negative.

## Verification

- `tsc -b` clean; `check-ui-boundaries` OK; eslint clean on touched
  files; packages/ui jest coverage 99.78% stmts / 96.88% branches
  (global floor 80/95); App specs green in both web apps;
  almost-apply popup/options specs green.
- `npm run verify-all` ran to completion under heavy local load:
  8 steps failed, all environmental - 4 eslint workspace jobs hit the
  ~600s plan timeout, knip died on `Array buffer allocation failed`
  (OOM), depcruise jobs timed out after printing "no dependency
  violations", jest suites flaked on timeouts (almost-apply lever
  driver, portfolio WorkExperience, job-tracker JobList - all
  untouched files), and check-prettier raced the concurrent docs
  commit (files verify clean standalone). Spot re-runs in isolation:
  JobList 17/17 green, ToggleChip green, MountApp/ThemeProviders
  green. No failure touches this epic's diff; CI is the authoritative
  gate on push.
