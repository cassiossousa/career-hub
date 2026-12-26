# Tooling Effectiveness Audit - 2026-11-23 (passes 2026-11-26, 2026-11-28)

Point-in-time audit of every lint/test/CI gate in this repo and the verdict for
each tool in the two 300-item evaluation catalogs. Durable rules live in
`AGENTS.md`; this file records _evidence_ - what each gate actually catches,
how often it fires, and whether it overlaps another gate.

## 1. Installed gates - what they actually do

| Gate                                           | Config                                                                        | What it enforces                                                                                                                                    | Evidence of value                                                                                                                                                                                                                                                                                                                                            | Verdict                                                                                              |
| ---------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| oxlint + Biome (`check-fast`)                  | root `package.json`, `biome.json`                                             | correctness/suspicious lint, formatting, import sorting                                                                                             | runs on every commit via lint-staged; sub-second                                                                                                                                                                                                                                                                                                             | **keep** - but note overlap with Prettier (see below)                                                |
| ESLint `strictTypeChecked`                     | `eslint.config.ts`                                                            | typed rules on `apps/*/src`, `packages/ui`                                                                                                          | catches type-unsafe patterns oxlint can't see                                                                                                                                                                                                                                                                                                                | **keep**                                                                                             |
| `sonarjs/cognitive-complexity` ≤ 10            | `eslint.config.ts`                                                            | complexity brake on AI-generated nesting                                                                                                            | 0 suppressions repo-wide                                                                                                                                                                                                                                                                                                                                     | **keep**                                                                                             |
| `@eslint-react` recommended-type-checked       | `eslint.config.ts`                                                            | React purity/immutability/compiler diagnostics                                                                                                      | covers React Compiler lint rules without the runtime compiler                                                                                                                                                                                                                                                                                                | **keep**                                                                                             |
| `eslint-plugin-react-hooks` recommended-latest | `eslint.config.ts`                                                            | rules-of-hooks + compiler-aware diagnostics                                                                                                         | same                                                                                                                                                                                                                                                                                                                                                         | **keep**                                                                                             |
| `react-you-might-not-need-an-effect`           | `eslint.config.ts`                                                            | bans derived-state `useEffect`                                                                                                                      | directly enforces AGENTS §2                                                                                                                                                                                                                                                                                                                                  | **keep**                                                                                             |
| `eslint-plugin-jsx-a11y`                       | `eslint.config.ts`                                                            | a11y JSX rules                                                                                                                                      | complements axe e2e audits                                                                                                                                                                                                                                                                                                                                   | **keep**                                                                                             |
| `eslint-plugin-security`                       | `eslint.config.ts` (app src, excl. services/specs)                            | XSS sinks, unsafe regex, object injection                                                                                                           | 1 warning currently (`detect-non-literal-regexp` in a spec)                                                                                                                                                                                                                                                                                                  | **keep**                                                                                             |
| `check-file` + `no-barrel-files`               | `eslint.config.ts`                                                            | naming conventions, no barrels in app src                                                                                                           | enforces slice architecture mechanically                                                                                                                                                                                                                                                                                                                     | **keep**                                                                                             |
| raw Web Storage ban                            | `no-restricted-syntax` in `eslint.config.ts`                                  | `localStorage`/`sessionStorage` only via `app/storage.ts`                                                                                           | 1 scoped spec override (documented)                                                                                                                                                                                                                                                                                                                          | **keep**                                                                                             |
| `dependency-cruiser` (`check-architecture`)    | per-app `.dependency-cruiser.cjs`                                             | **only circular deps** - the rich layer rules live in `architecture.spec.ts` (Jest)                                                                 | boundary enforcement actually happens in the Jest spec, not depcruise                                                                                                                                                                                                                                                                                        | **keep+tune** - consider moving boundary rules into depcruise config or accept spec as the real gate |
| `architecture.spec.ts` (Jest)                  | per app                                                                       | feature isolation, shared-component purity                                                                                                          | the real boundary gate                                                                                                                                                                                                                                                                                                                                       | **keep**                                                                                             |
| `jscpd` (`check-duplicate-code`)               | root script                                                                   | ≥5-line/40-token duplication across src+e2e+scripts                                                                                                 | ratchet; no baseline file - hard fail on any clone                                                                                                                                                                                                                                                                                                           | **keep**                                                                                             |
| `check-vocabularyulary`                        | `scripts/check-vocabularyulary.mjs`                                           | closed string vocabularies (union types, `as const` arrays, `z.enum` literals) declared in >1 form per workspace                                    | **real finding:** caught the `JobLevel` vocabulary declared 4x (union + const + zod + i18n map); a backend `"unknown"` value broke live parsing                                                                                                                                                                                                              | **keep** - added 2026-11-24 after a live outage; AST-based, complements jscpd's textual-only view    |
| `check-translation-usage`                      | `scripts/i18n/check-translation-usage.mjs`                                    | locale dictionary leaves never read by app code (both apps)                                                                                         | AST-resolves `messages.*` access, `const t = messages.x` aliases, `useTranslation()` destructures/renames, `Translation`/`Translation['a.b']` params & props (incl. imported `Props` types), `getDictionary()`, dynamic `Record` indexing, and string-method calls (`.replace`). Falsified via injected dead key + `node --test` spec with `--root` fixtures | **keep** - added after the dead-i18n-key sweep; parity stays with `dictionaries.spec.ts`             |
| `knip` (`check-dead-code`)                     | `knip.json`                                                                   | unused exports/deps/files                                                                                                                           | catches dead helpers AI leaves behind                                                                                                                                                                                                                                                                                                                        | **keep**                                                                                             |
| bundle budgets + delta ratchet                 | `scripts/audit-bundle-budget.mjs`                                             | per-app gzip JS/CSS budgets + >5 kB growth fails                                                                                                    | 150 kB portfolio / 420 kB job-tracker                                                                                                                                                                                                                                                                                                                        | **keep** - this is the real "no bloat" gate                                                          |
| `check-case-sensitivity`                       | `git-detect-case-change --check` (was `scripts/check-case-sensitivity.mjs`)   | filename casing vs committed tree                                                                                                                   | prevents Windows→Linux CI breaks                                                                                                                                                                                                                                                                                                                             | **keep** - swapped to the maintained tool 2026-12-07; same bug class, respects staged renames        |
| Jest coverage floors                           | per-app `jest.config.cjs`                                                     | single package-wide `global` floor per workspace (job-tracker, portfolio, almost-apply, packages/ui, packages/i18n)                                 | enforced in `verify-all`                                                                                                                                                                                                                                                                                                                                     | **keep**                                                                                             |
| Stryker mutation (`check:mutate:*`)            | `stryker*.config.mjs` per workspace + `scripts/mutation-targets.mjs` registry | kills surviving mutants in changed files (diff) + core globs                                                                                        | all workspaces (packages/ui scoped to `components/`); job-tracker diff baseline 83.15 (break 60) on 2026-11-23; packages/ui core baseline 53.80 (break 50) on 2026-11-24 - first run exposed that the 5s default `timeoutMS` faked a 98.37 score via mass mutant timeouts                                                                                    | **keep**                                                                                             |
| Playwright e2e + axe + visual regression       | `e2e/`, `playwright.config.ts`                                                | smoke, WCAG 2.1 AA, fault injection, pixel diffs (platform-suffixed baselines)                                                                      | real-browser gate CI runs in the pinned Playwright container                                                                                                                                                                                                                                                                                                 | **keep** - strongest gate in the repo                                                                |
| Lighthouse CI                                  | `lighthouserc.json`                                                           | perf ≥0.75, a11y ≥0.9, BP ≥0.9, CLS ≤0.1                                                                                                            | production-build assertions                                                                                                                                                                                                                                                                                                                                  | **keep**                                                                                             |
| MemLab (`audit-deep-runtime`)                  | `scripts/memlab-*.mjs`                                                        | leaked-object clusters on production bundle                                                                                                         | manual deep gate only                                                                                                                                                                                                                                                                                                                                        | **keep** (on-demand)                                                                                 |
| `npm audit` (`check-production-dependencies`)  | root script                                                                   | prod-dep vulnerabilities ≥high                                                                                                                      | in `verify-all`                                                                                                                                                                                                                                                                                                                                              | **keep**                                                                                             |
| Husky + lint-staged                            | `.husky/`, `lint-staged.config.mjs`                                           | oxlint+biome+prettier on staged files, chunked for Windows                                                                                          | typed ESLint deliberately excluded (30 s cost) - documented trade-off                                                                                                                                                                                                                                                                                        | **keep**                                                                                             |
| Pre-push orchestrator (`verify-pre-push`)      | `scripts/pre-push/pre-push-check.mjs` + `.husky/pre-push`                     | <10s hook: file-scoped check-mode lint/format/secretlint on unpushed diff + 15 repo gates in parallel (direct `node` spawns, no `npm run` overhead) | measured ~6.6s repo-gates-only / ~7.6s with file checks on Windows (2026-11); replaced `verify-push` in the hook (was minutes: typed ESLint ~30s, knip 17s, depcruise 15s, builds). Spec: `scripts/pre-push/pre-push-check.spec.mjs` (`node --test`, manual like the other `scripts/*.spec.mjs`). Heavy gates remain in CI `verify-all`                      | **keep** - hooks must stay fast; CI is authoritative                                                 |
| `tsc -b` strict                                | per-app `tsconfig.json`                                                       | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` (job-tracker only), `noUnusedLocals/Parameters` (both, added 2026-11-23)         | **drift found:** portfolio lacks the two index/optional flags - 36 errors if enabled; deferred to a dedicated pass                                                                                                                                                                                                                                           | **keep+tune**                                                                                        |

## 2. Overlaps and redundancies found

- **Biome formatter + Prettier both run in `verify-all`** (`check-fast` →
  `biome check`, then `check-prettier`). They mostly agree, so this is
  belt-and-suspenders rather than conflict - but it doubles format CI time.
  Candidate for consolidation (drop Biome's formatter, keep lint+assist, or
  vice versa) - **deferred**, low urgency.
- **`@/` Jest `moduleNameMapper` existed in both apps with zero `@/` imports** -
  dead config until the alias codemod (2026-11-23).
- **depcruise configs only forbid circular deps** - the actual architectural
  boundaries are enforced by `architecture.spec.ts`. Either enrich the
  depcruise configs or accept the spec as the boundary gate.
- **jest version drift:** `jest@29.7.0` + `jest-environment-jsdom@30.3.0` +
  `@types/jest@30` - works, but majors disagree; `syncpack` would catch this
  class (evaluated, not adopted yet).

## 3. New gates added 2026-11-23

| Addition                                                | Covers catalog items                                             | First-run findings                                                                                                                                                                                                                    |
| ------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `eslint-plugin-jest` (flat/recommended + curated rules) | test-theater enforcement                                         | caught ~10 genuinely assertion-free tests; fixed by adding real assertions or registering assertion helpers in `assertFunctionNames`                                                                                                  |
| `eslint-plugin-playwright` (flat/recommended)           | e2e anti-patterns                                                | 5 warnings (conditionals in e2e, intentional `.skip()` for macOS baseline absence) - warnings only, no errors                                                                                                                         |
| `eslint-plugin-regexp` (flat/recommended)               | ReDoS/regex hygiene                                              | **real finding:** `SKILLS_TAG_PATTERN` `/<!--\s*skills:\s*(.+?)\s*-->/` had polynomial-backtracking potential in `workModel.ts` + 2 specs - rewritten to `/<!--\s*skills:(.+?)-->/`; 4 unused capturing groups → non-capturing        |
| `eslint-plugin-no-relative-import-paths`                | `../../../` sprawl                                               | 10 deep imports in portfolio `features/resume` → rewritten to `@/`                                                                                                                                                                    |
| `@/` aliases                                            | tsconfig `paths` + `vite-tsconfig-paths` + existing jest mappers | both apps' jest configs already mapped `^@/` (dead until now)                                                                                                                                                                         |
| `eslint-plugin-new-with-error`                          | `Error()` without `new`                                          | 0 violations                                                                                                                                                                                                                          |
| Stryker for job-tracker                                 | mutation gap                                                     | first diff run: 83.15 ≥ break 60 (91 mutants, 6 survived - mostly storage-key literals and `??` defaults in `filterStore`/`uiStore`); required jest sandbox fixes (`**/src/**` testMatch, workspace-root-anchored `moduleNameMapper`) |
| Dependabot                                              | supply-chain PRs                                                 | weekly npm + github-actions, grouped minor/patch                                                                                                                                                                                      |
| `noUnusedLocals`/`noUnusedParameters`                   | dead code at compile time                                        | 0 violations on enable                                                                                                                                                                                                                |

## 4. Catalog verdicts (300 items, grouped)

**Already covered - no action:** sonarjs, depcruise, Biome, oxlint, Vite,
React Compiler _diagnostics_ (via react-hooks recommended-latest),
react-you-might-not-need-an-effect, @eslint-react≈eslint-plugin-react,
Zustand/TanStack Query (chosen state libs), Intl, Playwright, Testing
Library, MSW, Stryker, Jest coverage, eslint-plugin-security, Husky,
lint-staged, strict tsc, GH Actions, custom i18n (covers i18next/FormatJS),
custom typed boundaries (covers tRPC/GraphQL-codegen need), no-barrel-files,
check-file naming, fast-check (property testing), axe-core, MDX, AGENTS.md
(= item #175), npm audit.

**Adopted 2026-11-23:** eslint-plugin-jest, eslint-plugin-playwright,
eslint-plugin-regexp, eslint-plugin-no-relative-import-paths,
eslint-plugin-new-with-error, vite-tsconfig-paths, `@/` aliases,
noUnusedLocals/Parameters, Stryker job-tracker, Dependabot, .editorconfig.

**No value for this repo:** unicorn/perfectionist/simple-import-sort/
unused-imports/functional/immutable/no-loops/promise/array-func/yoda/
prefer-arrow (overlap sonarjs+strictTypeChecked+Biome+knip);
SonarQube/SonarCloud; eslint-plugin-depend/n/vitest-globals/storybook/
tsdoc/jsdoc/deprecate; all alternate bundlers/package managers/test
runners (Vite+oxlint+Biome+Jest optimal); tsd/expect-type/ts-pattern/io-ts
(zod+strict TS); Tailwind/Vanilla-Extract/Panda/CSS-Modules/Sass/Base-UI
(MUI+Emotion stays); ky/ofetch/Immer/RxJS/urql/TanStack-Router
(TanStack Query+axios+React Router cover); Cypress/WebdriverIO/Puppeteer/
nock/Sinon/Loki/Reg-suit/Argos/Storybook-\*/Vitest-UI (Playwright+MSW+
visual.spec+fast-check cover); k6 (API repo's `load.yml` covers);
observability SaaS (Sentry/Datadog/NewRelic/OTel/LogRocket/etc. - none
justified for a portfolio+internal tracker today); pnpm/Turborepo/Lerna/
Yarn/semantic-release/pkg-pr-new/publint (npm workspaces, private
packages, Vercel per-app); webpack/Parcel/Babel-pipeline/Rollup-direct/
lightningcss/terser/unplugin/plugin-react-swc (Vite internals);
MUI-X; Docusaurus/VitePress/TypeDoc/Swagger-UI/Redoc/git-cliff (AGENTS.md

- MDX content serve the docs role); Docker/Compose for FE; alternate
  cloud hosts (Vercel); feature-flag platforms; backend items (API repo's
  domain); release-safety infra items (Vercel immutable deploys + instant
  rollback cover the SPA case).

**Deferred with trigger:** React Compiler runtime (needs React 19/babel -
lint diagnostics already active); Storybook/Chromatic (Playwright
visual.spec renders every route - revisit at component-library scale);
RHF+resolvers (zod covers API boundary - revisit if form count grows);
TanStack Table/Virtual (revisit on table perf pain); Sentry (job-tracker
prod error visibility later); Codecov/Coveralls (PR coverage comments -
needs hosted account decision); CSP headers (needs careful Vite SPA
rollout); portfolio `noUncheckedIndexedAccess`+`exactOptionalPropertyTypes`
(resolved 2026-12-04 - moved into root `tsconfig.base.json`, all projects
extend it, `tsc -b` clean); verbatimModuleSyntax (churn untested).

**Evaluated and rejected:** `syncpack` - `npx syncpack lint` flags only
convention false-positives (`@career-hub/ui: "*"` workspace specifiers,
peer-range vs pinned mismatches, unparseable `overrides` object) and does
not catch the intra-file `jest@29`/`jest-environment-jsdom@30` drift it
was adopted to find. `commitlint` - history is already conventional-style.
`gitleaks` CI step - no secrets scanner today, but requires a workflow
change (AGENTS §4 explicit-request rule); revisit if wanted. `eslint_d`,
`dpdm`, `perfectionist`, `simple-import-sort`, `eslint-plugin-unicorn` -
redundant with oxlint+Biome+dependency-cruiser already in the fast path.

## 5. Second catalog pass - 2026-11-26 (210 items)

A third-party 210-item tooling catalog was dispositioned against this file's
prior verdicts plus a fresh repo audit. ~75% repeated already-covered or
previously-rejected items. User decision: **no new npm dependencies** - all
adoptions use existing deps, custom `.mjs` gates, or specs.

### Adopted / implemented 2026-11-26

| Addition                                                                   | Covers                                                                                      | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check-environment-variables` (`scripts/check-environment-variables.mjs`)  | env-var documentation drift - **stale-docs direction only since 2026-12-07**                | Undeclared-read direction moved to `eslint-plugin-env-example` (`env-example/no-undeclared-env`, error + `no-dynamic-env` warn in `eslint.config.ts`, scoped to `apps/*/src` + `vite.config.ts`, specs exempt) - stronger AST coverage (destructuring, computed keys, write exclusion) with per-file `.env.example` discovery and inline squiggles. The script keeps the reverse direction (documented-but-unreferenced) plus `fileEnv`/`vite-env.d.ts` read forms the plugin can't see; `--root` flag for fixtures. Spec: `src/test/checkEnvVars.spec.ts`. Wired into `verify-all`/`verify-push`/pre-push. |
| `check-mock-contract` (`apps/job-tracker/scripts/check-mock-contract.mjs`) | MSW handler ↔ OpenAPI drift                                                                 | Every `http.<method>('<path>')` in `src/mocks/` must match a `contract/openapi.json` route (OpenAPI `{param}` ≡ MSW `:param`/`*`). 50 handlers verified. Spec: `checkMockContract.spec.ts`. Wired into `verify-all`/`verify-push`.                                                                                                                                                                                                                                                                                                                                                                          |
| Falsification-spec backfill                                                | repo rule: every gate proves it catches defects                                             | New specs: `checkApiMocks.spec.ts` (uncovered route, dynamic URL, empty scan), `auditBundleBudget.spec.ts` (budget exceed, >5 kB baseline delta), `packageVercel.spec.ts` (Build Output API v3 layout, double SPA fallback, malformed rewrite, missing vercel.json). `check-workspace-install.mjs` stays exempt per AGENTS §2 category (non-deterministic install simulation). `check-api-mocks`/`package-vercel` gained `--app-root`/`--root` fixture flags to enable this.                                                                                                                                |
| MSW fault-injection specs                                                  | React Query error/retry UI was only tested on happy path + 404/409                          | `client.spec.ts`, `JobList.spec.tsx`, `ManualJobForm.spec.tsx` now cover 500, 429, network error, malformed JSON, and delayed responses via `server.use()` overrides.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| i18n interpolation parity                                                  | `{placeholder}` token drift across locales (key parity already gated)                       | `dictionaries.spec.ts` in both apps asserts placeholder-token sets match per key across en/pt-BR.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Zustand persist corruption specs                                           | corrupted JSON / version-mismatch / quota-exceeded paths                                    | `persistedState.spec.ts` + `storage.spec.ts` (job-tracker) cover corrupt payloads, schema drift, `QuotaExceededError`, disabled storage.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Job-tracker e2e: history/deep-link/quota                                   | `useUrlSyncedFilters` had no back/forward, reload, or direct-URL coverage                   | `e2e/navigation.spec.ts` + `e2e/resilience.spec.ts`: back/forward restores filter state, reload preserves deep-linked filters, storage-quota degradation.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Portfolio deep-a11y e2e                                                    | skip-link/landmarks/aria-live/focus-return/reduced-motion/forced-colors/200% zoom uncovered | `e2e/a11y.spec.ts`. **Found + fixed a real WCAG 2.4.1 gap:** no skip-to-content link existed - added shared `SkipLink` (`@career-hub/ui`) + `skipToContent` i18n key (4 locale files), wired into both apps' layouts. Also fixed a double-`h1` on `/resume` (`ResumeHeader` h1→h2, variant unchanged).                                                                                                                                                                                                                                                                                                      |
| Playwright failure artifacts + pageerror gate                              | no `pageerror`/`console.error` collection; bare `list` reporter                             | Both `playwright.config.ts`: `trace`/`video`/`screenshot` retain-on-failure, `html` reporter, shared `e2e/fixtures.ts` fails tests on uncaught page errors and console errors.                                                                                                                                                                                                                                                                                                                                                                                                                              |

### Dependency re-evaluation (2026-11-26, revised same day after merit review)

| Item                                                                                                                                                                                                                                                          | Verdict                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `eslint-plugin-testing-library`                                                                                                                                                                                                                               | **Adopted** (7.16.2, root devDep). Scoped ruleset on `*.spec.*`/`*.test.*`: `prefer-screen-queries`, `no-node-access`, `no-await-sync-events`, `await-async-utils`, `no-unnecessary-act`, `prefer-user-event` minus the noisy `render-result-naming-convention` (disabled - `render()` return vars renamed instead). Initial triage: 38 violations fixed (container/document `querySelector` → `screen.getByRole`/accessible queries; misleading `render`-result names). `eslint-plugin-react-refresh` stays **rejected** - component-library-only concern, N/A for Vite SPAs + raw-TS `packages/ui`. |
| `fast-check` for job-tracker                                                                                                                                                                                                                                  | **Adopted** (4.10.2, scoped). Property specs for pure boundary modules only: `src/i18n/interpolate.spec.ts` (roundtrip, no-op, token preservation) and `skillNameKey` properties in `services/skills.spec.ts` (idempotence, trim/lowercase/single-space invariants). Deliberately NOT blanket-rolled out - component/hook specs stay example-based; Stryker covers mutation breadth.                                                                                                                                                                                                                  |
| `secretlint` in lint-staged                                                                                                                                                                                                                                   | **Adopted** (14.0.1 + preset-recommend 13.1.0). `.secretlintrc.json` at root; lint-staged runs it on code+doc globs and `*.env*`. Verified it catches `ghp_*` tokens and PEM private keys; full-repo scan clean. `gitleaks` CI step remains deferred (workflow change needs explicit request).                                                                                                                                                                                                                                                                                                        |
| `actionlint`/`zizmor` for `ci.yml`                                                                                                                                                                                                                            | **Rejected on merit** (re-evaluated). External binaries (Go/Rust) for one minimal workflow (`contents: read`, no risky perms, no `pull_request_target`, no injection surface). Revisit trigger: a second workflow or deploy/preview automation lands.                                                                                                                                                                                                                                                                                                                                                 |
| oxlint deep pass (`-D pedantic/style/restriction/nursery/perf`)                                                                                                                                                                                               | Triage run: style 7073, restriction 1931, nursery 2275, pedantic 528, perf 38 violations - **no category is clean**, so none enabled. `perf` is closest (38); several are intentional patterns (sequential `await` in sync scripts). Revisit `perf` after targeted cleanup. `check-fast` stays `correctness`+`suspicious`.                                                                                                                                                                                                                                                                            |
| Jest `restoreMocks: true`                                                                                                                                                                                                                                     | **Adopted** in all three `jest.config.cjs` - full suites green in every workspace (job-tracker 361, portfolio 122, packages/ui 49). Restores `jest.spyOn` mocks between tests; `jest.mock` module mocks unaffected.                                                                                                                                                                                                                                                                                                                                                                                   |
| Storybook/Ladle, network/CPU-throttling e2e, multi-browser matrix, MemLab for job-tracker, Vercel preview smoke, `web-vitals` lib, React Profiler/why-did-you-render, portfolio tsconfig strictness flags, license-checker gate, on-demand bundle visualizers | **Deferred with triggers** (unchanged from §4; triggers recorded there).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### 210-item verdict summary

- **Already covered / previously rejected / N/A:** ~155 items (repeat catalog
  entries in new wording - Storybook, Vitest, syncpack, turbo/nx, lefthook,
  attw/publint, stylelint/lightningcss, Sentry/observability SaaS, k6, CSP,
  React Compiler runtime, Codecov, etc.).
- **Implemented above:** 9 capability areas (env gate, mock-contract gate,
  falsification backfill x3 scripts, MSW fault injection, i18n parity,
  persist corruption, history/deep-link e2e, deep-a11y e2e, Playwright
  hardening) plus 2 real defects fixed (skip-link, double h1).
- **Adopted after merit re-evaluation:** 3 items
  (`eslint-plugin-testing-library`, scoped `fast-check`, `secretlint`).
- **Rejected on merit:** 2 items (`eslint-plugin-react-refresh`,
  `actionlint`/`zizmor` - triggers recorded above).
- **Deferred with trigger:** ~15 items.
- **Evaluated, not adopted:** oxlint extra categories; on-demand diagnostics.

## 6. Third catalog pass - 2026-11-28 (104 items)

A 104-item frontend/monorepo tooling catalog was dispositioned against §1-§5.
~70 items were already covered or previously rejected; the user relaxed the
"no new deps" constraint to **open-source devDependencies allowed**, while
security scanning stayed **on-demand** (no CI workflow change). Five genuine
gaps were implemented; `jest-mock-extended` was trialed and rejected on merit
(see below).

### Adopted / implemented 2026-11-28

| Addition                                                                     | Covers catalog items                                                    | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `expectNoA11yViolations` (`packages/ui/testkit/a11y.ts`, `axe-core@4.14.1`)  | axe-core in unit specs (jest-axe's role, without the wrapper dep)       | First run caught **two real WCAG failures**: MUI `Select` components in `ApplicationTable` (per-row status) and `ManualJobForm` (area/level/source) had no `labelId`/`id` association - fixed via `useId()` per the existing `FilterBar` pattern. `color-contrast` disabled (jsdom has no layout); e2e axe remains authoritative for contrast. Specs: OptionGroup, FilterBar, ApplicationTable, ManualJobForm, ProjectDetails.                      |
| `analyze-bundle` (`scripts/analyze-bundle.mjs`, `source-map-explorer@2.5.3`) | vite-bundle-visualizer / rollup-plugin-visualizer / source-map-explorer | On-demand treemap: rebuilds the app with `--sourcemap`, emits `.bundle-analysis/report.html` + `report.json` (gitignored) plus a gzip-size table. No build-config change; not a gate (same exempt category as `lighthouse-run.mjs`). Verified on job-tracker (41 assets).                                                                                                                                                                           |
| `export-portfolio-snapshot` (`scripts/export-portfolio-snapshot.mjs`)        | - (replaces `check:content` + `sync:projects`)                          | Fetches `GET /api/portfolio/site` + `GET /api/github/projects` and writes the committed `portfolio.snapshot.<locale>.json` fallbacks (`{locale, generatedAt, document, projects}`). `--check` diffs content ignoring `generatedAt`. Manual/CI-optional - requires the API to be reachable.                                                                                                                                                          |
| `check-supply-chain` (`scripts/check-supply-chain.mjs`)                      | Semgrep/OSV-Scanner intent for dependency provenance (on-demand only)   | Audits `package-lock.json`: registry-only `resolved` URLs, `integrity` present, no git/file/http deps, `hasInstallScript` reported for manual review. First run: clean; 5 install-script packages noted (esbuild, fsevents, msw, puppeteer, sleep). Spec: `checkSupplyChain.spec.ts` (pass + 5 falsification fixtures). Wired into the `verify-all` `all` suite since the gate-efficacy pass (§14); still excluded from `verify-push` and pre-push. |

### Evaluated and rejected this pass

- **`jest-mock-extended`** - trialed against `content.spec.ts` (the repo's only
  hand-rolled `jest.Mocked` intersections). Its `DeepMockProxy` typing cannot be
  reached without `as unknown as` casts (banned by AGENTS §2) or loses mock
  method typing; existing `jest.mock` automock + `jest.MockedFunction` + MSW
  already cover the need. Uninstalled.
- **`remark-lint`** - lints prose style; content is API- and GitHub-sourced,
  so upstream edits would fail CI on style the repo doesn't own. The retired
  `check:content` validated the structural contract of the old MDX pipeline.
- **`jest-when`, `jest-extended`** - redundant with `mockReturnValueOnce`
  idioms and `@testing-library/jest-dom` matchers.
- **`eslint-plugin-import-x`, `madge`, `dpdm`, `ts-prune`** - covered by
  no-relative-import-paths + dependency-cruiser + Biome organizeImports + knip.
- **`publint`, `are-the-types-wrong`** - packages are private, unpublished,
  raw-TS source; no publish surface to lint.
- **`Pa11y`, `WAVE`, `jest-axe`, `vitest-axe`** - axe already runs in Playwright
  e2e (authoritative, real browser) and now in Jest via the testkit helper.
- **`stylelint`, `lightningcss`** - one CSS file in the repo (`App.css`),
  formatted by Biome.
- **`vite-bundle-visualizer`, `rollup-plugin-visualizer`** -
  source-map-explorer covers the same treemap on demand without touching
  `vite.config.ts`.
- **`Trivy`, `Syft`, `Grype`, `Cosign`, `Checkov`, `Hadolint`** - no
  containers/IaC/Dockerfile in this repo.
- **`pip-audit`, `Bandit`, `Vulture`, `deptry`** - Python tooling; the
  career-hub-api repo owns that surface.
- **`detect-secrets`, `TruffleHog`** - secretlint (lint-staged + full-repo
  scan) already covers the commit-stage role.
- **`tsd`, `expect-type`** - redundant with strict `tsc` + zod; `type-fest`
  was already a dependency.
- **`k6`, `Locust`** - previously rejected; API repo's `load.yml` owns load
  testing.
- **`Storybook`/`@storybook/test`, `Ladle`** - unchanged deferred trigger
  (component-library scale); Playwright visual.spec renders every route.
- **`web-vitals` library, Playwright CDP throttling, React Profiler /
  why-did-you-render, multi-browser matrix, MemLab for job-tracker,
  license-checker, Vercel preview smoke, portfolio tsconfig strictness flags**
  - unchanged deferred triggers from §4/§5.
- **`@total-typescript/ts-reset`** - global type augmentation; revisit on
  first real `Response.json()`/unknown-narrowing pain.
- **`npm audit`/`npm ls`/`npm outdated`, `git bisect`, `git worktree`,
  `React.lazy`/`<Suspense>`, `PerformanceObserver`,
  `performance.getEntriesByType`, Chrome DevTools panels, Bundlephobia,
  Vercel Build Output API, `actions/cache`** - builtins, platform primitives,
  informational tools, or already implemented (`package-vercel`,
  `cache: npm`).

### 104-item verdict summary

- **Already covered / previously rejected / N/A:** ~85 items.
- **Implemented:** 4 capability areas (Jest axe helper + 2 real a11y fixes,
  bundle visualizer, content gate, supply-chain audit).
- **Adopted-then-rejected on merit:** 1 (`jest-mock-extended`).
- **Deferred with trigger:** ~10 items (unchanged triggers above).
- **Rejected on merit:** ~8 items.

## 7. Fourth pass - AI-agent context & local models (2026-11-28)

Disposition of a suggestion (YouTube comment thread) to have the LLM train
"tiny local models" on the project so the agent gets fast, specialized
answers without re-scanning the codebase - plus two reply threads proposing
(a) code-bound guardrails + agent config over fine-tuning, and (b) a learned
model that picks which unit tests to run per modified file.

| Suggestion                                            | Verdict                                           | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tiny local models / LoRA fine-tuned on the codebase   | **Rejected**                                      | Non-deterministic, unverifiable output - violates the deterministic-gate rule (AGENTS §2); GPU/runtime infra for unproven iteration savings; embeddings/RAG adds a stale-index failure mode worse than grep. The underlying need - project-specialized context without re-scanning - is already served deterministically by `.agents/context/` area files (read at session start + scout refresh), `AGENTS.md` + `.agents/skills/`, and typed gates. No revisit trigger identified. |
| Code-bound guardrails + editing the agent config      | **Already adopted - this is the repo's approach** | AGENTS.md constitution, per-workspace AGENTS.md, skills loaded at planning start, ESLint `strictTypeChecked` + sonarjs + security plugins, ~20 deterministic gates. Convention stands: each observed agent mistake becomes a lint rule or gate, not a trained model.                                                                                                                                                                                                                |
| LLM that learns which unit tests to run per file diff | **Adopted deterministically**                     | Same outcome, zero model infra: `npm run check-test-changed` (`scripts/test-changed.mjs`, Jest `--findRelatedTests` per workspace) here; `uv run python scripts/test_changed.py` (stdlib AST reverse-import graph with conservative full-suite fallback) in career-hub-api. Both are dev tools, deliberately NOT wired into `verify:*`/lint-staged - subset semantics differ from the full-suite gates.                                                                             |

## 8. Fifth pass - complexity & data gates (2026-12-02)

Triggered by a 30-operand `or` chain + 80-row lookup table shipped in
career-hub-api's `apply_answer_slots.py` (mirrored by hand in
almost-apply's `SLOT_PATTERNS`). Disposition of the SOLID-analysis
recommendations, measured before adopting:

| Addition                                                                                                                                                               | Verdict                                  | Evidence                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check-logical-or-chains` (`scripts/check-logical-or-chains.mjs`)                                                                                                      | **Adopted**                              | TS-AST gate: any maximal `                                                                                                                                                                                             |     | `chain >5 operands fails. First run caught 4 sites (job-tracker status chain, 2 i18n-usage predicate chains, snapshot shape guard). Specs:`check-logical-or-chains.spec.mjs`. |
| `check-data-literals` (`scripts/check-data-literals.mjs`)                                                                                                              | **Adopted with baseline**                | Module-level array/object literals >15 elements fail outside data dirs (i18n/locales, data/, contract/, mocks, generated, testkit exempt); `data-literals-baseline.txt` counts may only shrink.                        |
| ESLint complexity pack (`complexity` 6, `max-depth` 3, `max-params` 4, `max-lines-per-function` 45, `sonarjs/cognitive-complexity` 8, `sonarjs/no-duplicate-string` 3) | **Adopted - violations fixed repo-wide** | Applied to `apps/*/src`, `packages/*`, AND `scripts/**/*.mjs` (previously zero ESLint coverage). ~490 sites fixed in the adopting change; thresholds are the measured worst-offender ceiling - ratchet down, never up. |
| Backend mirror (`check_or_chains.py`, `check_data_literals.py`, pylint `too-many-boolean-expressions`)                                                                 | **Adopted in career-hub-api**            | Same semantics via `ast`; baselines in `scripts/data_literals_baseline.txt`.                                                                                                                                           |
| Shared slot-rules JSON contract (API-owned, synced to almost-apply)                                                                                                    | **Adopted**                              | `job_tracker_api/domain/apply_slot_rules.json` loaded via `importlib.resources`; `apps/almost-apply/scripts/sync-slot-rules.mjs --check` freshness gate. Replaces the hand-synced duplicate tables.                    |
| Module-level literal gate with NO baseline/exemptions                                                                                                                  | **Rejected**                             | i18n dictionaries and rules modules (`job_classification_rules.py` precedent) are data-by-design; strict mode would force artificial splits. Baseline ratchet captures the intent.                                     |
| Ruff PLR0911/13/17, PLR2004, mccabe@6                                                                                                                                  | **Deferred with evidence**               | 5/24/6/572/53 violations measured 2026-12 - FastAPI handlers legitimately exceed pylint defaults; documented in `pyproject.toml`, revisit with a threshold pass.                                                       |
| "ACID-like" client mutation guardrails as gates                                                                                                                        | **Rejected as gates**                    | Already conventions: TanStack Query mutations, zod boundary validation, demo/live safety boundary. No deterministic lint rule expresses rollback/idempotency - kept as review guidance in AGENTS.md.                   |

## 9. Sixth pass - agent-determinism lint rules (2026-12-04)

Goal: make the repo legible/actionable for AI coding agents the way
big-tech monorepos do - stable selectors agents can target, deterministic
rules that remove ambiguity, zero-tolerance for the classic AI-slop
patterns. Disposition of the researched plugin inventory:

| Addition                                                                                                    | Verdict                        | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `eslint-plugin-agentlint@0.1.2` (`require-stable-selector`)                                                 | **Adopted**                    | Every JSX element with an interaction handler needs `data-agent-id`/`data-testid`/`id`. First run: ~259 violations across 102 files - resolved via AST codemod inserting semantic kebab-case ids plus `'data-agent-id'` prop plumbing through ~55 custom components (data-\* bypasses TS prop checks, so forwarding is manual). Template suffixes restricted to data expressions - never locale-rooted `t.*` lookups.                                      |
| `eslint-plugin-llm-core@0.37.8` (curated subset, `eslintAgentRules.ts`)                                     | **Adopted, curated**           | `prefer-nullish-coalescing` caught 9 real `\|\|` fallbacks; consistency rules adopted. Dropped after measurement: `no-magic-numbers` (833 hits concentrated in data files where literals ARE the content - fakeIdentity, theme tokens, mock seeds), `no-unknown-parameters`, `no-unsafe-dictionary-type`, `no-await-in-loop`. Note: `consistent-exports` does not exist in 0.37.8 (0.38 addition).                                                         |
| `eslint-plugin-ai-guard@1.4.7`                                                                              | **Adopted**                    |                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Custom `no-restricted-syntax` bans                                                                          | **Adopted**                    | Hex literals outside `packages/ui/theme`, inline `style={{...}}` objects (named `CSSProperties` consts allowed - AppErrorBoundary crash fallback), `Math.random`/`crypto` randomness (allowlist: `fakeIdentity.ts`, `entryEditorShared.ts`), `ExportDefaultDeclaration` repo-wide (~20 files converted to named exports; 4 locale files → named `dictionary`; jest `svgMock`s exempt - they must default-export for `import logo from './x.svg'` interop). |
| Core rules `eqeqeq` (null-ignoring), `no-console` (warn/error), `consistent-type-imports`                   | **Adopted**                    | 0 violations at adoption                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `noImplicitReturns` + `noImplicitOverride`                                                                  | **Adopted**                    | Added to base tsconfig; 1 `override` fix needed                                                                                                                                                                                                                                                                                                                                                                                                            |
| tsconfig consolidation: `packages/tsconfig.base.json` → root `tsconfig.base.json`, all 5 projects extend it | **Adopted**                    | Apps previously re-declared strict flags inline; base now carries `exactOptionalPropertyTypes` + `noUncheckedIndexedAccess` for ALL projects (resolves the deferred portfolio-alignment item - `tsc -b` clean). `playwright.config.ts` files gained `../../config/playwright.base.ts` in `include` for composite-project file listing.                                                                                                                     |
| `check-dependency-versions` (`scripts/check-dependency-versions.mjs`)                                       | **Adopted**                    | Shared deps (declared by 2+ workspaces) must resolve to one lockfile version; transitive-only nesting exempt. Allowlist documents sanctioned splits (React 19 in almost-apply, Vite 6/8, zod via chromium-bidi). Spec: `check-dependency-versions.spec.mjs` (6 tests). Wired into `verify-all`/`verify-push`.                                                                                                                                              |
| `check-duplicate-code` extended to workspace-root config files                                              | **Adopted after dedup**        | jscpd can't glob - `scripts/check-duplicate-code.mjs` wrapper enumerates config files explicitly. Found 3 real clone families first: byte-identical `.dependency-cruiser.cjs`, playwright/stryker config headers → deduplicated into `config/` shared bases (`playwright.base.ts`, `stryker.base.mjs`, `.dependency-cruiser.cjs`) with thin per-app wrappers. Spec: `check-duplicate-code.spec.mjs` (4 tests).                                             |
| stylelint, `@axe-core/react`, agent-ready, Fluent ESLint plugin, Meta `ai/*` rules                          | **Rejected / already covered** | Zero hand-written CSS; axe-core already in e2e+Jest; agent-ready is a v0.0.0 placeholder; repo is MUI not Fluent; Meta `ai/*` rules already inside react-hooks v7 recommended-latest.                                                                                                                                                                                                                                                                      |
| `syncpack`                                                                                                  | **Rejected (re-confirmed)**    | Evaluated 2026-11-26 - flags only convention false-positives, misses real drift; `check-dependency-versions` covers the actual failure mode (multi-version lockfile resolution) with zero deps.                                                                                                                                                                                                                                                            |

**Result:** ESLint violations 1,223 → 0 on adoption. The diff is intentionally
large (~185 files) - `data-agent-id` plumbing touched most components once;
subsequent agent edits get deterministic lint feedback instead of silent
ambiguity.

## 10. Seventh pass - gate consolidation into ESLint/libraries (2026-12-07)

Goal: replace bespoke `scripts/check-*.mjs` gates with maintained libraries
or local ESLint rules where the check is per-file AST analysis. ESLint
cannot express git-index scans, cross-file analysis, or baseline ratchets -
those scripts stay. Disposition:

| Gate                                                                 | Verdict        | Evidence                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `check-case-sensitivity`                                             | **Adopted**    | `git-detect-case-change --check` (maintained, purpose-built; `--check` exits 1 for CI). npm script name kept so `verify-suites`/pre-push wiring is unchanged; pre-push invokes the tool's `dist/index.cjs` directly. Spec: `src/test/checkCaseSensitivity.spec.ts` (fixture-repo falsification incl. staged case-variant injection).                                         |
| `check-environment-variables`                                        | **Split**      | Undeclared-read direction → `eslint-plugin-env-example@0.1.1` (`env-example/no-undeclared-env` error, `no-dynamic-env` warn; AST-based, per-file `.env.example` discovery, inline squiggles, specs exempt). Script keeps documented-but-unreferenced + `fileEnv`/`vite-env.d.ts` forms the plugin can't see. Caveat: plugin is young (single author) - revisit if it stalls. |
| `check-logical-or-chains`                                            | **Local rule** | `eslint-plugin-sequence` **rejected** - peer range `eslint: 9.x` vs repo ESLint 10.15.0. Ported to `@cassioss/max-leaf-conditions` in `@cassioss/eslint-plugin` (source: `cassiossousa/eslint`) - counts leaf conditions across `&&`/`                                                                                                                                       |     | `/`??` chains (max 4), parens flattened by the parser for free. |
| `check-lint-suppressions`                                            | **Local rule** | `@cassioss/no-lint-suppressions` in `@cassioss/eslint-plugin` (source: `cassiossousa/eslint`) - same 7-pattern ban, but scans AST comments instead of raw lines: string literals containing `eslint-disable` no longer false-positive (strictly tighter).                                                                                                                    |
| `@cassioss/unicode-guard` (for `check-ascii`)                        | **Adopted**    | Custom rule in `@cassioss/eslint-plugin` (source: `cassiossousa/eslint`) superseded the ratchet: pure-ASCII identifiers/comments with diacritic-folding + safe-symbol autofix, strings/templates/regex/JSX text exempt. Per-file fixes fit ESLint's model where a count ratchet did not; `check-ascii` retired.                                                              |
| `eslint-plugin-no-data-blocks` (for `check-data-literals`)           | **Rejected**   | Count-only threshold rule; loses module-level scoping and the baseline ratchet that is the gate's actual value.                                                                                                                                                                                                                                                              |
| Filename plugins (`filenames`, `filename-rules`, `check-file`)       | **Rejected**   | Only see linted files; the gate covers ALL git-tracked files (md/json/txt). `check-file` already installed for app-source naming.                                                                                                                                                                                                                                            |
| i18next plugins (`i18next`, `unused-locale-keys`, etc.)              | **Rejected**   | Assume `t('key.string')` + JSON locales; repo resolves `messages.a.b` member access on TS dictionary modules - different model.                                                                                                                                                                                                                                              |
| `pactwork` / `openapi-mock-validator` / `mokapi-msw-adapter`         | **Rejected**   | Mock generators/servers with contract validation, not gates for "every apiClient call has an MSW handler". Heavier than the ~100-line scripts they would replace.                                                                                                                                                                                                            |
| `eslint-plugin-unicorn` `no-abusive-eslint-disable`, `mess-detector` | **Rejected**   | Cover only `eslint-disable*` directives (half the banned set) or are obscure; the local rule covers all 7 patterns.                                                                                                                                                                                                                                                          |
| `syncpack`, `npm audit signatures`                                   | **Rejected**   | syncpack checks manifest ranges, not lockfile resolution (`check-dependency-versions` owns that); audit signatures covers a different supply-chain slice than `check-supply-chain`.                                                                                                                                                                                          |

**Result:** two scripts deleted, two npm scripts removed from `verify-all`/
`verify-push` (enforcement now rides `check-lint`, already in both suites),
two pre-push gates dropped (typed ESLint is too slow for the <5s pre-push
budget; verify-push/CI still gate). Local rules live in `@cassioss/eslint-plugin`
(published; source `cassiossousa/eslint`), spread via `configs.recommended`;
falsification spec
`src/test/eslintLocalRules.spec.ts` lints virtual files through
`eslint --stdin` so the real flat-config wiring is what gets tested.

## 11. Eighth pass - AI-delegation guardrails (2026-12-07)

Prompted by the "delegate code to AI without losing ownership" workflow
audit: the repo already layered guardrails (AGENTS.md rules → skills →
ESLint/import gates → CI), but four gaps remained — no chunking artifact
for large single-part changes, no diff-size tripwire, per-machine-only
permission config, and no blind-panel review mechanism.

| Addition                                                            | Verdict   | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `epic-chunk` skill (`.agents/skills/epic-chunk/`, mirrored in api)  | **Added** | Chunk contract (goal, write scope, ≤20-file budget, DoD, dependencies) for changes estimated >~15 files; complements `multi-part-change` which only decomposes cross-part work.                                                                                                                                                                                                                                                                                                                                                                           |
| `check-diff-size` gate (`scripts/check-diff-size.mjs` + spec)       | **Added** | Blast-radius tripwire in `verify-all`/`verify-push`: fails >120 files vs `origin/main` merge-base unless a commit carries `large-change`; warns >40. Pre-push prints an advisory count. Falsification spec: `scripts/check-diff-size.spec.mjs`.                                                                                                                                                                                                                                                                                                           |
| `guard-hook.mjs` PreToolUse + `.devin/config.json`                  | **Added** | Code-enforced layer the video recommends: blocks `.env*` writes (except `*.example`) and destructive git (force-push to main/master, `reset --hard`, `clean -f`, worktree-discarding `checkout`/`restore`); committed `deny`/`ask` permission rules. Spec: `gates/guard-hook.spec.mjs` upstream (19 cases). **Correction (§14):** the hook ships in dev-standards' `standard` profile but no `.devin/hooks.v1.json` wiring exists in any consumer - only the `.devin/config.json` permission layer is active; career-hub does not vendor the hook at all. |
| `review-council` skill + `reviewer` subagent (`.agents/`, mirrored) | **Added** | Blind parallel reviewer panels (correctness/security/test-weight/architecture lenses) + counselor synthesis; `ideate` mode for upfront design ideation. Same-model panels — `model:` pinning left open for a true multi-model council.                                                                                                                                                                                                                                                                                                                    |

## 12. How to use this file

Re-run the audit when adding/removing gates. Update verdicts, not just the
tool list - a gate that never fires and has no suppressions is either
perfectly preventive or dead weight; check `git log` for the commit that
introduced it and any CI failure it caught before deciding.

## 13. Gate provenance - dev-standards vendoring (2026-12-08)

Most gates audited above are now **vendored from `cassiossousa/dev-standards`**
(the canonical cross-repo standards repo) via the `.standards/` submodule +
`standards.config.json` + `sync-standards.mjs`. Vendored: shared
`.agents/skills/` + `.agents/agents/`, `scripts/check-*` gates and specs,
`scripts/new-code/`, the verify/pre-commit runner engine (`verify-all`,
`verify-suites`, `verify-step-runner`, `run-script-plan`, `script-runner`),
`.devin/` configs, `lint-staged.config.mjs`, `commitlint.config.mjs`,
`.husky/` hooks. `check-standards-drift` (`sync-standards.mjs check`) runs in
pre-push and verify suites and fails on any drift or submodule-pin mismatch.

Still repo-local (monorepo- or app-coupled): `scripts/pre-push/`,
`scripts/check-script-triggers.mjs`, `scripts/tree-rules/`, `scripts/i18n/`,
`scripts/mutation-targets.mjs`, `scripts/check-mutation-*.mjs`,
`scripts/mutation-shard-weights.mjs` + `mutation-shard-weights.json`,
`scripts/run-stryker.mjs`, `scripts/analyze-bundle.mjs`,
`scripts/audit-bundle-budget.mjs`, `scripts/check-workspace-install.mjs`,
`scripts/export-portfolio-snapshot.mjs`, `scripts/package-vercel.mjs`, and the
app-local `apps/*/scripts/` gates. Effectiveness verdicts above apply
regardless of provenance; future gate edits belong upstream in
dev-standards when the gate is vendored.

## 14. Gate-efficacy study - 2026-12-11

Method: every documented efficacy claim (AGENTS.md anti-patterns, suite
wiring in `standards.config.json`, this file's verdicts) was checked
against four evidence classes - spec/falsification coverage, wiring
reachability (suites, pre-push, lint-staged, CI), git fire-history
(touch counts per gate over ~4 weeks), and rule→gate mapping. Findings
are classified D1-D8 (doc-claims-unenforced, enforced-but-undocumented,
weak/missing falsification, dead weight, overlap, placement violation,
cost outlier, doc drift). The mechanical inventory now lives in
`scripts/gate-inventory.mjs` (deterministic reporter, fitness command
for the `gate-efficacy` hill in `.agents/hills/`).

### What the evidence showed

**Spec coverage is genuinely good.** Every `check-*`/gate `.mjs` in both
`dev-standards/gates/` and career-hub `scripts/` (+ `pre-push/`,
`new-code/`, `i18n/`, `tree-rules/`) carries a co-located spec with real
falsification cases - spot-checked `check-mutation-diff` (git-cwd failure
path, shard subsetting), `check-diff-coverage` (16 tests). The 13
spec-less top-level scripts and 16 spec-less dev-standards files are all
helpers/libs (`walk`, `logger`, `gate-config`, `repo-scan`, diff-coverage
internals) - consistent with the "every gate has a spec" rule; helpers
are exempt by design.

**Wiring is enforced, not just documented.** `check-script-triggers`
mechanically requires every `check-*` script to appear in a verify suite,
CI, pre-push, or lint-staged - or be named in its `MANUAL_SCRIPTS`
exemption list. No dead gates found; the few unwired scripts
(`check-test`, `check-analyze-bundle`, `check-audit-runtime`,
`check-export-snapshot`, `check-test-changed`) are declared manual and are
developer tooling, not merge gates.

**Two real falsification gaps found and fixed:**

- `check-visual-baseline-drift` (CI PR gate) had NO spec and hardcoded
  `origin/main...HEAD` with no fixture path. Added
  `check-visual-baseline-drift.spec.ts` (jest, git-fixture repo with a
  synthetic `refs/remotes/origin/main`) covering fail / baseline-updated /
  `no-visual-change` escape / spec-file-skip / no-change paths. Gate
  manually falsified on all paths before the spec was written.
- `sync-slot-rules` (pre-push contract gate) had NO spec and no way to
  point at a fixture tree. Added `--app-root` support (shared
  `career-hub-api-source.mjs` parser now accepts `--app-root` and
  `--flag=value` forms) plus `apps/almost-apply/src/test/
syncSlotRules.spec.ts` (stale/missing/fresh/unknown-arg). The sibling
  `sync-api-contract` got the same `--app-root` target override; its
  `--check` spec is still deferred because it must run the
  openapi-typescript codegen - noted as remaining D3.

**Incidental spec bug fixed:** `career-hub-api-source.spec.mjs` asserted
the monorepo checkout directory is literally named `career-hub` - fails
in any differently-named worktree. Now asserts the structural
app→repo-root relationship. 10/10 green.

### Mismatch taxonomy results

- **D1 doc-claims-unenforced (3, accepted as judgment rules):**
  prop-drilling >6 props, single-use helpers, and "every gate carries
  tests" for _new_ scripts have no mechanical enforcer. The first two
  are inherently judgment calls; the third is covered only by
  diff-coverage floors on changed files - no gate fails when a new
  `check-*.mjs` lands without a spec. Candidate
  upstream gate if wanted.
- **D2 enforced-but-undocumented:** none material - suite steps all
  trace to docs or are self-evident infrastructure.
- **D3 weak/missing falsification:** the two gates above (fixed) +
  `sync-api-contract --check` (flag added, spec deferred on codegen dep).
- **D4 dead weight:** none. Orphan-classified scripts are helpers,
  manual exempt tools, or data modules (`tree-rules/*` consumed by
  `check-tree`).
- **D5 overlap:** none new. The env-var split (eslint-plugin-env-example
  for undeclared reads + script for documented-but-unreferenced) is
  already documented and complementary.
- **D6 placement:** `check-mutation-floor` is vendored into career-hub
  `scripts/` with spec but intentionally NOT wired into suites (per
  dev-standards-only directive); it lives in dev-standards'
  `profiles.json` standard profile for consumers that opt in. All other
  repo-local gates are genuinely app/API-coupled (contract syncs,
  visual baselines, scaffolds) - correctly placed.
- **D7 cost outlier:** Stryker mutation CI shards remain the long pole
  (pending/long-running in recent runs) - a known cost issue, not a
  correctness issue (the `gate-times`/`test-coverage` hills that tracked
  it were pruned 2026-12-21; the gates themselves are unchanged).
  Shard assignment is now
  cost-balanced (`mutation-shard-weights.json` + LPT bin-packing;
  regenerate weights with the `mutation:weights`
  npm script after core-surface changes). Weight resolution and unit
  expansion live in `scripts/mutation-shards.mjs`, the range-cutting
  algorithm in `scripts/mutation-ranges.mjs`, both re-exported through
  `mutation-targets.mjs`. File weights alone could not
  split a single mega-file, so files over `RANGE_SPLIT_MIN_WEIGHT` also
  carry committed `ranges` - sub-file `file:startLine:startCol-endLine`
  mutation targets whose boundaries avoid every mutant span (a cut inside
  a mutant would silently drop it). LPT then packs range units instead of
  whole files; the residual pole is any mutant span too large to cut
  (e.g. a function-body `BlockStatement` mutant), which is a hard floor
  under Stryker's contiguous-range semantics. Ranges are line/column
  positions, so each entry carries a source hash: shard time falls back
  to the whole file when the source drifted (balance degrades, coverage
  never does), and weights must still be regenerated after core-surface
  changes to restore balancing. CI uploads each
  shard's `reports/*.json` as a `mutation-report-*` artifact, so real
  weights come from `gh run download <run> -n mutation-report-<ws>` +
  repeated `--report` flags rather than a local 3h unsharded run.
- **D8 doc drift (fixed + one open):** this pass already corrected the
  `check-vocabulary` name typo, pre-push count, and supply-chain wiring
  claims. Open: the AGENTS.md exempt-by-category list names
  `audit-runtime.mjs` and `lighthouse-run.mjs`, but the actual files are
  `run-runtime-audit.mjs` and `run-lighthouse-audit.mjs` - the exemption
  _intent_ is clear but the filenames are stale.

### Verdict changes this pass

| Gate                          | Before                               | After                                              |
| ----------------------------- | ------------------------------------ | -------------------------------------------------- |
| `check-visual-baseline-drift` | wired, no spec (D3)                  | keep - spec added, falsified                       |
| `sync-slot-rules`             | wired, no spec, no fixture path (D3) | keep - `--app-root` + spec                         |
| `sync-api-contract`           | wired, no spec (D3)                  | keep - `--app-root` added; `--check` spec deferred |
| `career-hub-api-source` spec  | worktree-name brittle                | fixed - structural assertion                       |

No gate was weakened, removed, or re-verdicted downward. The
`gate-efficacy` hill (`.agents/hills/gate-efficacy.md`) now owns ongoing
measurement via `scripts/gate-inventory.mjs`.

## 15. Ninth pass - module-boundary & determinism coverage (2026-12-12)

A 20-item proposal of large-monorepo ESLint rules and repo/CI gates was
dispositioned against §1-§14. ~70% was already covered; four genuine gaps
were closed. Per-item verdicts:

| Proposal area                                                                                              | Verdict                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 deep/relative cross-package imports                                                                     | Covered - `no-relative-import-paths` (depth ≤2, `@/` alias), `@career-hub/ui` `exports` map; verified zero deep/`../../../` cross-workspace specifiers                                                                                                                     |
| A2 one-way layering (shared ↛ features/apps)                                                               | Covered for portfolio + job-tracker (`architecture.spec.ts`); **extended to almost-apply** (`src/architecture.spec.ts`: engine dirs ↛ `ui/`, `ui/` ↛ `fill/`)                                                                                                              |
| A3 cross-feature / lateral coupling                                                                        | Covered for the two `features/` apps; almost-apply has no `features/` dir - its layering spec covers the equivalent invariant                                                                                                                                              |
| A4 circular dependencies                                                                                   | **Extended** - depcruise `no-circular` previously ran only on portfolio + job-tracker; now all five workspaces (`check-architecture` plan + per-workspace scripts)                                                                                                         |
| A5 explicit direct dependencies                                                                            | Covered by knip unlisted-dependency reporting + `check-workspace-install` (Vercel install simulation); no new gate needed                                                                                                                                                  |
| B1-B6 floating/misused promises, require-await, consistent-type-imports, no-non-null-assertion, no-console | Already ON via `strictTypeChecked` + `eslintAgentRules.ts` (verified against installed configs; non-null assertion is stricter than proposed - specs included)                                                                                                             |
| B7 `Date.now()`/`Math.random()` outside seams                                                              | `Math.random`/`crypto` already banned repo-wide; **added ambient-clock ban** (`Date.now()`, `new Date()`, `Date()`) scoped to deterministic core via `no-restricted-syntax` - `new Date(value)` constructors stay legal; two documented render-time-seam files allowlisted |
| C1 single-consumer helper gate                                                                             | Adopted upstream first: dev-standards PR #31/#32 landed `check-single-use-files` (replaced `check-test-only-exports`), vendored + wired into `verify-all`/`verify-push` before this pass                                                                                   |
| C2 zero-test-only-exports                                                                                  | Superseded upstream by `check-single-use-files`; knip `--production` covers the production-import requirement - deliberately not vendored                                                                                                                                  |
| C3 differential mutation                                                                                   | Already exists (`check-mutation-diff` on PRs, `check-mutation-core` floors)                                                                                                                                                                                                |
| C4 monotonic baseline/ratchet                                                                              | Covered - bundle delta ratchet, `data-literals-baseline.txt`, Stryker floors, coverage floors, `check-diff-coverage`, `confirm-allowlist`                                                                                                                                  |
| C5 bundle budget                                                                                           | Already exists (`audit-bundle-budget` per-app gzip + >5 kB delta ratchet)                                                                                                                                                                                                  |
| C6 dependency version consistency                                                                          | Already exists (`check-dependency-versions` + allowlist)                                                                                                                                                                                                                   |
| C7 contract/generated drift                                                                                | Already exists (`check-api-mocks`, `check-mock-contract`, `check-api-contract`, `sync-slot-rules`)                                                                                                                                                                         |
| C8 affected-scope fast feedback                                                                            | Already exists - `verify-agent`/`verify-push`/`verify-all` three-tier model matches the proposal exactly                                                                                                                                                                   |

### Changes landed this pass

- `check-architecture` (dependency-cruiser `no-circular`) extended from 2
  to all 5 workspaces: `apps/almost-apply` (`entrypoints` + `src`),
  `packages/ui`, `packages/i18n` gained `check-architecture` scripts and
  plan legs in `orchestrators/script-plan-definitions.mjs`. First run on
  almost-apply caught **two real cycles** in `src/testkit/`
  (`browser.mock.ts` ↔ `boundedFillE2e.ts` via a type-only back-edge);
  fixed by moving the harness contract types (`SentReport`,
  `SentMessage`, `BoundedFillHarness`) into `browser.mock.ts` - the mock
  no longer imports the harness module.
- New `apps/almost-apply/src/architecture.spec.ts` (Jest, reuses
  `@career-hub/ui/testkit` source-scan helpers): engine dirs
  (`api`/`boards`/`fill`/`messaging`) never import `ui/`; `ui/` never
  imports `fill/`. Falsified with a temporary violating import.
- ESLint `no-restricted-syntax` block in `eslintAgentRules.ts`: ambient
  clock reads banned in deterministic core (`apps/*/src/{services,app,
store,types,i18n}`, almost-apply `api`/`boards`/`fill`/`messaging`,
  `packages/i18n`, `packages/ui/{theme,pdf}`). Only 2 pre-existing sites
  (`applicationStaleness.ts`, `jobMeta.ts`) - both are documented
  render-time-reference seams, allowlisted with pointers to their
  comments. `new Date(value)` constructors verified legal via probe.
- No new npm dependencies were needed - every adopted item uses existing
  tooling (depcruise, ESLint core selectors, vendored gates).

**Rejected on merit:** `eslint-plugin-import-x`/`import` plugin
(residuals covered by existing plugins + knip), `check-test-only-exports`
vendoring (superseded upstream; knip `--production` covers), matcher/style
ESLint rules (the proposal's own warning - repo already relaxed
`max-lines` and exempted spec surfaces for exactly this reason; the
`@cassioss` plugin dropped matcher-heuristic spec rules in #26).
