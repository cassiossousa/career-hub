---
area: ui-package
paths: packages/ui/
last-reviewed: a484c5f08988f3d32d59bc4b2b45f3856ee251d4
---

# packages/ui (@career-hub/ui)

## Contract: raw TS source, no build

Private unpublished package (`0.0.1`, pinned exactly by consumers). There is NO build/bundler/publish pipeline - apps import TypeScript source directly through the `exports` map:

- `@career-hub/ui/theme` → `theme/index.ts`
- `@career-hub/ui/components` → `components/index.ts`
- `@career-hub/ui/pdf` → `pdf/index.ts` - resume PDF document schema + `ResumePdfDocumentMeta` provenance type shared with job-tracker
- `@career-hub/ui/testkit` → `testkit/index.ts` - test helpers consumed by app `architecture.spec.ts` files and ui specs only, never production app code
- `@career-hub/ui/e2e` → `testkit/e2eFixtures.ts` - e2e-only fixtures

Do not add a bundler, `dist/` publish pipeline, or changesets. `index.ts` barrels are exempt from `no-barrel-files` (exports map points at them). App imports must use the subpath exports - never deep-import internals.

**Promotion bar (2026-12-26):** a component enters this package only with a second app-level consumer; it must take all labels/strings via props (no app i18n/store/router imports) and ship a colocated spec in the same change. Full doctrine with citations: `clean-frontend-change` skill Step 3.5 + `ui-ux-guidelines` §13.8-10 and its "Component reuse & promotion governance" source corpus; hill: `component-reuse`. Mechanical half is gated by `npm run check-ui-boundaries`.

## Contents

- `components/` - MUI-based shared components, incl. the resume-PDF viewer split into TWO components (no `mode` prop on either): `ResumePdfViewer` is the continuous one-page renderer (extra `pageSx` prop for print/chrome overrides, e.g. portfolio print margins), `PagedResumePdfViewer` wraps `PagedResume` for measured fixed-A4 pagination. `ResumePdfBlocks.tsx`'s `buildResumePdfBlocks(document, labels)` builds the canonical ordered blocks (header + sections, with per-section `renderSlice` descriptors for pagination) shared by BOTH renderers - block ordering changes must go through it, never into one renderer only. `types.ts` holds the aliases, `RESUME_PDF_VIEWER_MODES`/`ResumePdfViewerMode` (`'one-page' | 'multi-page'` - consumed by job-tracker's `DocumentEditorLayout previewMode` switch, not by the viewers themselves), `RESUME_PDF_BLOCK_KINDS`, and `ResumePdfViewerLabels`; all exported via `components/index.ts`. Committed in major refactor: added `Feedback.tsx` (save/error feedback component) and `StatusChip.tsx` (status badge component); theme primitives restructured (primitives.ts deleted, semanticDark.ts and semanticLight.ts updated). Committed in 2026-12 UI reuse epic (e194561): promoted `ConfirmDialog` (confirmation dialog with cancel/confirm actions), `PageHeader` (page title with breadcrumbs slot and optional actions), and `ToastStack` (global toast container rendering `Toast` items with auto-dismiss) from job-tracker - all take labels/strings via props and ship colocated specs.
- `pdf/` - `resumePdfDocumentSchema` (zod) validates the resume-document JSON the job-tracker app renders/previews; `schemaVersion` defaults to 1 for pre-versioning documents and an optional `meta` provenance envelope (`locale`, `source`, `versionId`, `applicationId`, `jobId`, `generatedAt` - ADR 0035, rendering ignores it). `ResumePdfDocumentMeta` type is exported from `pdf/index.ts`.
- `theme/` - MUI theme.
- `testkit/` - a11y/testing helpers for consumer specs. `a11y.ts` exports `expectNoA11yViolations(container)` (axe-core, WCAG 2.x A/AA tags; `color-contrast` disabled because jsdom has no layout - e2e axe is the authoritative contrast check). Consumers: app `architecture.spec.ts` files, component specs in both apps and `components/`.
- Runtime deps: `@mui/material`, `@emotion/react`, `@emotion/styled`, `flag-icons`; peers `react`/`react-dom` ^18. Pin identical versions to siblings; declare only what this package's build/tests touch - no root test tooling redeclaration.

## Gates

- `tsc -b` project reference from root solution tsconfig (emits declarations for type-checking; consumers still use source).
- ESLint `strictTypeChecked` + a11y/jsx rules, same as `apps/*/src`.
- Own Jest project (`jest.config.cjs`, jsdom) via `npm run check-test[:cov] --workspace @career-hub/ui` and inside `verify-all`; single package-wide `global` coverage floor over `components/` + `pdf/` (the spec'd dirs - `theme/`/`testkit/` stay excluded until they gain specs; re-include a directory when it does), recalibrated in `6d0a586` from 53.80 to 50 based on first real CI measurement.
- jscpd clone scanning, knip dead-code, same lint-staged/prettier/oxlint/biome fast gates.
- Stryker scope is `components/` + `pdf/`, via root `scripts/mutation-targets.mjs` registry (`srcPrefixes` array - `check-mutation-diff.mjs` matches changed files against any prefix); extend registry globs when other dirs gain tests.

## Pitfalls

- Because consumers compile the TS source directly, a type error here breaks BOTH apps' builds - `npm run check-types` (root `tsc -b`) is the real gate.
- New components need specs in `components/` (or `pdf/` for schema work) or they ship uncovered and outside the mutation scope.
- `pdf/schema.ts` is the shared contract for resume-document JSON: keep it permissive-but-typed (optional fields, defaults) since backend documents predate versioning; unknown keys are stripped, not rejected.
- `testkit/` exports must stay test-only - production app code importing it is an architectural violation.
- `testkit/storageContract.ts` takes an injected `Storage` (never touches `localStorage` itself - the `no-restricted-syntax` storage ban applies here too); app `storage.spec.ts` files pass `window.localStorage`. `testkit/` is excluded from the `security/detect-non-literal-fs-filename` rule via `eslint.config.ts` (same treatment as `apps/*/src/test/**`) - its fs walkers take caller-supplied roots by design.
- Printing is native `window.print()` (committed in `8b65104`): `printElement.ts` (hidden-iframe approach) was DELETED along with its spec and barrel export; `PdfViewer` no longer owns a print-target ref - `resumePrintGlobalStyles`' `@media print` block hides everything outside the `.resume-print-page` subtree so only the document prints. Chrome pitfall preserved in `printPage.ts`: the parser drops a print rule when `:not(:has(...))` leads the selector list - keep the single `:not(:is(.resume-print-page, .resume-print-page *, :has(.resume-print-page)))` form; a spec guards it. Consumer specs now spy on `window.print` instead of querying an iframe (see portfolio `Resume.spec.tsx`). Committed in `5252764`: `PdfViewer` now passes `sx` as an ARRAY (`base → resumePrintPageSx → pageSx`) so MUI merges per-property - a plain spread let a consumer `'@media print'` block clobber the whole key and drop `border:0`/`box-shadow:none`/`box-decoration-break:clone`, printing paper borders at page edges; `resumePrintGlobalStyles` also emits `.resume-print-page { margin: 0 !important }` because ancestor Stack spacing margins out-specify the paper's own `m: 0` even under `display: contents` ancestors. Committed in `a1f7f19`: the print `Button` is left-aligned (`justifyContent: 'flex-start'`). Committed in `18c4511`: `ResumePdfSection` wraps each section title + `Divider` in a `breakInside`/`breakAfter: 'avoid'` Stack so a title can't orphan at a printed page bottom - matches the paged viewer's `packPageUnits` head/entry bonding; keep that wrapper when touching section rendering. Committed in `20acf25`: resume section spacing tightened (`ResumePdfPrimitives.tsx`) - section titles reduced to `spacing={0.25}` for closer-to-divider positioning, entry headers use `spacing={0}` with negative margin on subtitle and `mt: 0.125` on meta to equalize ink gaps; role titles now bolded (`fontWeight: 700`).
- Dead-code prune: `components/ResumePdfViewer/pagination.ts` exports tagged `@public` (PAGE_BLOCK_GAP_PX constant for e2e).

## Exemplars

Curated good-example files for this area live in `.agents/exemplars/index.json` (neighbors-as-good-examples hill; `node .agents/exemplars/verify.mjs` enforces resolution + citation). Relevant ids: `ui/feedback-primitives` (shared Feedback primitives), `ui/resume-pdf-viewer` (label-injected viewer chrome - app-agnostic package component shape), `ui/error-boundary` (shared fault-isolation boundary + colocated spec), `ui/theme-tokens` (single design-token source for palette, elevation, and semantic colors), `ui/toast-stack` (store-decoupled toast list - labels via props, timers internal), `ui/confirm-dialog` (single-purpose confirm dialog - two-consumer promotion output), `ui/page-header` (minimal title/subtitle/actions composition).
