---
area: portfolio-app
paths: apps/professional-portfolio/
last-reviewed: 5652945ae7662f1bb602f3ce57bd7b3df3a80231
---

# apps/professional-portfolio

## Product purpose

The public face of the owner's professional presence: a Vite + React SPA (MUI 9, Emotion) presenting work experience, projects, and resume content to recruiters/visitors. It must stay publicly accessible — it is the portfolio, not an authenticated app. i18n is English + pt-BR with dictionaries that must stay in sync; e2e exercises both locales. All user-facing strings come from dictionaries — never hard-code.

## Layout & boundaries

- `src/app/` — theme, `routePaths` constants, wiring. `src/app/storage.ts` is the ONLY Web Storage module (raw access throws when storage disabled).
- `src/features/<domain>/` — `home`, `projects`, `resume`, `work-experience`. Feature isolation is enforced twice: `check:arch` (dependency-cruiser) AND `src/architecture.spec.ts` (no sibling-feature imports; `src/components/` can't import features/services).
- `src/services/`, `src/i18n/` (Provider wires `createTranslationProvider` from `@career-hub/i18n`; `dictionaries.spec.ts` uses its `/testkit` `describeLocaleContract` — see `i18n-package.md`), `src/types/`, `src/test/` — shared infrastructure.
- `content/projects/*.mdx` at REPO ROOT — GitHub-synced project content (`npm run sync:projects`); `sync:projects:check` fails when stale. Only this app renders it.
- One hand-typed backend touchpoint: `src/services/portfolio/languages.ts` fetches public `GET /api/portfolio/languages` from job-tracker-api — no codegen; the `isPortfolioLanguageView` type guard must be re-verified when that shape changes (see `multi-part-change` skill).

## Gates that bite here

- **Visual regression is the strictest ritual in the repo.** `e2e/visual.spec.ts` baselines are platform-suffixed (`*-win32.png` local, `*-linux.png` inside the Playwright container). Baseline changes land in the same PR as the visual change; pixel-neutral refactors use the `no-visual-change` commit marker. `/projects` is excluded (upstream MDX churn). `npm run update:visual-baselines` is the full ritual.
- **Bundle budget:** 150 kB JS / 20 kB CSS gzip + `.bundle-baseline.json` delta ratchet (>5 kB growth fails; intentional growth needs `--update-baseline` in the same PR).
- **`audit:deep`** is portfolio-scoped: arch spec → Playwright (smoke/WCAG AA/resilience/visual) → memlab leak check on the production build → Lighthouse budgets (perf ≥0.75, a11y ≥0.9, CLS ≤0.1).
- Coverage: single package-wide `global` Jest floor; Stryker `check:mutate:core` covers `services/`, `types/`, `i18n/dictionaries.ts`, `app/storage.ts`, `app/routePaths.ts` (break < 85 fails).
- Jest-level a11y: `@career-hub/ui/testkit`'s `expectNoA11yViolations` (axe-core; `color-contrast` off under jsdom) is applied to component specs (e.g. ProjectDetails) — complements, never replaces, the e2e axe audit.

## Pitfalls

- tsconfig does NOT yet enforce `noUncheckedIndexedAccess`/`exactOptionalPropertyTypes` (alignment pending — see `docs/tooling-effectiveness.md`); code must still be written as if it did.
- e2e specs live in `e2e/` and are excluded from Jest — don't add Jest-importable helpers there. Custom e2e assertion helpers must be registered in the root `eslint.config.ts` playwright `expect-expect` `assertFunctionNames` list or specs fail lint (see `monorepo.md`); `playwright/no-skipped-test` allows conditional `test.skip` for platform-gated visual baselines. `f22cc99` moved in-test conditionals into helpers (`applyLocale` in `resilience.spec.ts`) and collects-then-asserts in `smoke.spec.ts` to satisfy those rules — keep new specs lint-clean the same way.
- Never add Vercel Deployment Protection or commit `VITE_*` values.
- Committed in `ae09cb9`: `projects.description` i18n key deleted from `types/i18n.ts` + en/pt-BR locales — dead-key cleanup alongside the new root `check:i18n` gate (`scripts/check-i18n-usage.mjs`, AST-based: an `en.ts` leaf nothing consumes fails `verify:push`/`verify:all`; see `monorepo.md`). Removing a dictionary key means all three files (en, pt-BR, `types/i18n.ts`) together.
- Committed in `b82b19d` (`no-visual-change`): the resume page was unified onto `@career-hub/ui`'s `ResumePdfViewer` — the ONE-PAGE continuous component (it has no `mode` prop; multi-page is a separate `PagedResumePdfViewer` the portfolio does not use). `features/resume/components/*` (hand-rolled ResumeHeader/Section/Experience/Projects/Skills) is DELETED; `ResumeDocument` now builds a `ResumePdfDocument` via new `src/services/resume/resumeDocument.ts` (`toPortfolioResumePdfDocument` + `buildPortfolioResumePdfLabels`) and renders `ResumePdfViewer` with print-aware `pageSx` (print margins `14mm`, no maxWidth). Only projects tagged `topics: ['resume']` flow in (the filter moved from `Resume.tsx` into the service), and languages prefer live `usePortfolioLanguages` API data (`proficiencyLabel` mapped to `proficiency`) over the i18n fallback. `services/skills.ts` `collectSkillGroups(roles, projects?)` now also collects project `technologies` (canonicalized via `canonicalSkillName` alias map, e.g. 'Tailwind CSS'→'Tailwind'; unknown tech warns + skips) and returns only skills actually mentioned, sorted — it feeds ONLY the resume document's `skillGroups`. i18n `resume.languages` entries changed from plain strings to `{ name, proficiency }` objects (en + pt-BR + `types/i18n.ts` in sync); new `educationTitle`/`certificationsTitle` keys exist but the document emits no education/certification entries yet. Specs: `resumeDocument.spec.ts` covers the service; `ResumeDocument.spec.tsx` was rewritten for the new structure.
