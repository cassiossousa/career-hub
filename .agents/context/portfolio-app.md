---
area: portfolio-app
paths: apps/professional-portfolio/
last-reviewed: 40bf7893bfe9eeb4019c1198054ec92241506992
---

# apps/professional-portfolio

## Product purpose

The public face of the owner's professional presence: a Vite + React SPA (MUI 9, Emotion) presenting work experience, projects, and resume content to recruiters/visitors. It must stay publicly accessible — it is the portfolio, not an authenticated app. i18n is English + pt-BR with dictionaries that must stay in sync; e2e exercises both locales. All user-facing strings come from dictionaries — never hard-code.

## Layout & boundaries

- `src/app/` — theme, `routePaths` constants, wiring. `src/app/storage.ts` is the ONLY Web Storage module (raw access throws when storage disabled).
- `src/features/<domain>/` — `home`, `projects`, `resume`, `work-experience`. Feature isolation is enforced twice: `check:arch` (dependency-cruiser) AND `src/architecture.spec.ts` (no sibling-feature imports; `src/components/` can't import features/services).
- `src/services/`, `src/i18n/` (Provider wires `createTranslationProvider` from `@career-hub/i18n`; `dictionaries.spec.ts` uses its `/testkit` `describeLocaleContract` — see `i18n-package.md`), `src/types/`, `src/test/` — shared infrastructure.
- Content comes from job-tracker-api: `GET /api/portfolio/site` (per-locale documents, camelCased, `projects` excluded — GitHub owns projects) + `GET /api/github/projects`. `src/data/portfolio.snapshot.<locale>.json` (one per locale, each `{locale, generatedAt, document, projects}`) is the committed fallback — regenerate with `npm run export:portfolio-snapshot` (env `API_URL`; `--check` diffs content ignoring `generatedAt`). The export script also guards against mojibake (`assertCleanUnicode` rejects UTF-8-as-cp1252 lead-byte pairs and U+FFFD before writing). The old MDX pipeline (`content/`, `services/content.ts`, `services/github.ts`, `services/projects/*`, `services/work-experience/*`, `services/portfolio/languages.*`) is DELETED.
- `src/services/portfolio/siteData.ts` is a `useSyncExternalStore` store: the snapshot is the SYNCHRONOUS baseline — `status` is only `'loading' | 'ready'` (no `'error'`; content is never unavailable), `getSnapshot` must return a stable per-locale reference (memoized `snapshotStates`). State carries `source` (`'api'|'snapshot'|'mixed'`) and `asOf` (`generatedAt` when any snapshot section serves, `null` when fully API). `siteMappers.ts` maps `SiteDocument.experience` → roles for `WorkExperience`/`Resume`.
- `main.tsx` `AppFooter` reads `asOf` and passes it to `components/Footer` (`contentUpdatedAt` prop → "Content last updated {date}" via `footer.contentUpdated` i18n key, `Intl.DateTimeFormat(locale, {dateStyle:'long'})`, hidden in print) — components can't import services, so the prop is drilled from the entry.

## Gates that bite here

- **Visual regression is the strictest ritual in the repo.** `e2e/visual.spec.ts` baselines are platform-suffixed (`*-win32.png` local, `*-linux.png` inside the Playwright container). Baseline changes land in the same PR as the visual change; pixel-neutral refactors use the `no-visual-change` commit marker. `/projects` is excluded (upstream content churn — GitHub-synced projects change without a repo commit). `npm run update:visual-baselines` is the full ritual.
- **Bundle budget:** 150 kB JS / 20 kB CSS gzip + `.bundle-baseline.json` delta ratchet (>5 kB growth fails; intentional growth needs `--update-baseline` in the same PR).
- **`audit:deep`** is portfolio-scoped: arch spec → Playwright (smoke/WCAG AA/resilience/visual) → memlab leak check on the production build → Lighthouse budgets (perf ≥0.75, a11y ≥0.9, CLS ≤0.1).
- Coverage: single package-wide `global` Jest floor; Stryker `check:mutate:core` covers `services/`, `types/`, `i18n/dictionaries.ts`, `app/storage.ts`, `app/routePaths.ts` (break < 85 fails).
- Jest-level a11y: `@career-hub/ui/testkit`'s `expectNoA11yViolations` (axe-core; `color-contrast` off under jsdom) is applied to component specs (e.g. ProjectDetails) — complements, never replaces, the e2e axe audit.

## Pitfalls

- tsconfig does NOT yet enforce `noUncheckedIndexedAccess`/`exactOptionalPropertyTypes` (alignment pending — see `docs/tooling-effectiveness.md`); code must still be written as if it did.
- e2e specs live in `e2e/` and are excluded from Jest — don't add Jest-importable helpers there. Custom e2e assertion helpers must be registered in the root `eslint.config.ts` playwright `expect-expect` `assertFunctionNames` list or specs fail lint (see `monorepo.md`); `playwright/no-skipped-test` allows conditional `test.skip` for platform-gated visual baselines. `f22cc99` moved in-test conditionals into helpers (`applyLocale` in `resilience.spec.ts`) and collects-then-asserts in `smoke.spec.ts` to satisfy those rules — keep new specs lint-clean the same way.
- Never add Vercel Deployment Protection or commit `VITE_*` values.
- Committed in `ae09cb9`: `projects.description` i18n key deleted from `types/i18n.ts` + en/pt-BR locales — dead-key cleanup alongside the new root `check:i18n` gate (`scripts/check-i18n-usage.mjs`, AST-based: an `en.ts` leaf nothing consumes fails `verify:push`/`verify:all`; see `monorepo.md`). Removing a dictionary key means all three files (en, pt-BR, `types/i18n.ts`) together.
- Jest maps `/app/env$` → `src/test/env.ts` stub (same pattern as job-tracker) because `src/app/env.ts` reads `import.meta.env`, which ts-jest can't execute — specs exercise `siteData` via a `fetchMock` + `jsonResponse`/`portfolioSiteFixture` helpers in `src/test/`.
- Feature specs mock `services/portfolio/siteData` through `src/test/portfolioSiteDataMock.ts` (`jest.mock('...', () => mockPortfolioSiteData())`, pass `{ projects: [] }` to override) — never re-inline the factory, jscpd fails on the duplication. The shared `document === null` fallback UI is `components/ContentUnavailable` (message prop; components can't read i18n services).
- Committed in `b82b19d` (`no-visual-change`): the resume page was unified onto `@career-hub/ui`'s `ResumePdfViewer` — the ONE-PAGE continuous component (it has no `mode` prop; multi-page is a separate `PagedResumePdfViewer` the portfolio does not use). `features/resume/components/*` (hand-rolled ResumeHeader/Section/Experience/Projects/Skills) is DELETED; `ResumeDocument` now builds a `ResumePdfDocument` via new `src/services/resume/resumeDocument.ts` (`toPortfolioResumePdfDocument` + `buildPortfolioResumePdfLabels`) and renders `ResumePdfViewer` with print-aware `pageSx` (print margins `14mm`, no maxWidth). Only projects tagged `topics: ['resume']` flow in (the filter moved from `Resume.tsx` into the service), and languages prefer live `usePortfolioLanguages` API data (`proficiencyLabel` mapped to `proficiency`) over the i18n fallback. `services/skills.ts` `collectSkillGroups(roles, projects?)` now also collects project `technologies` (canonicalized via `canonicalSkillName` alias map, e.g. 'Tailwind CSS'→'Tailwind'; unknown tech warns + skips) and returns only skills actually mentioned, sorted — it feeds ONLY the resume document's `skillGroups`. i18n `resume.languages` entries changed from plain strings to `{ name, proficiency }` objects (en + pt-BR + `types/i18n.ts` in sync); new `educationTitle`/`certificationsTitle` keys exist but the document emits no education/certification entries yet. Specs: `resumeDocument.spec.ts` covers the service; `ResumeDocument.spec.tsx` was rewritten for the new structure.
