---

title: career-hub
repo: https://github.com/cassiossousa/career-hub
demo: https://professional-portfolio-mu-gray.vercel.app
featured: true
category: fullstack
technologies:

- React
- TypeScript
- Material UI
- Vite
- Jest
- ESLint
- WXT
summary:
- "npm-workspaces monorepo: public portfolio SPA, private job tracker SPA, browser extension, and shared ui/i18n packages"
- "Shared ESLint rules via the published @cassioss/eslint-plugin package"
- "Automated resume generation and browser PDF export driven by GitHub project metadata"
highlights:
- Custom ESLint rules published as @cassioss/eslint-plugin
- npm-workspaces monorepo with shared ui and i18n packages
- Automated resume generation and browser PDF export
- WCAG 2.1 AA accessibility enforced in e2e tests
- Projects synced live from GitHub READMEs

---

[English](README.md) | [Português (pt-BR)](README.pt-BR.md)

# career-hub

npm-workspaces monorepo for a personal career presence: a public portfolio SPA, a private job tracker SPA, a browser extension, shared `ui`/`i18n` packages, and shared ESLint rules via the published `@cassioss/eslint-plugin`. The portfolio is built with React, TypeScript, Vite, and Material UI; content and GitHub-sourced projects are served by the separate career-hub-api backend, with committed per-locale snapshots as the offline fallback.

## Project Summary

- npm-workspaces monorepo: portfolio SPA, job tracker SPA, browser extension, shared packages, and shared ESLint rules from `@cassioss/eslint-plugin`.
- Built a developer portfolio with React, TypeScript, and Vite.
- Implemented automatic resume generation from project metadata stored in repositories.
- Added a browser-printable resume that can be saved as PDF.

## Tech Stack

### Core

- Vite
- TypeScript
- React
- Material UI

### Testing

- Jest

### Tooling

- ESLint
- Prettier

## Architecture Highlights

- GitHub repositories act as the single source of truth for project metadata.
- Resume pages are dynamically generated from structured project data.
- Resume content is generated from bundled project and work experience metadata.

## Workspace Structure

- `apps/professional-portfolio` contains the React/Vite portfolio website.
- `apps/job-tracker` contains the React/Vite job tracker app.
- `apps/professional-portfolio/src/data` holds the committed per-locale
  content snapshots used as the offline fallback.
- `scripts` contains repository maintenance and gate tooling.
- `apps/*` and `packages/*` are npm workspace boundaries (shared `ui` and
  `i18n` packages live under `packages/`).
- Shared ESLint rules (`@cassioss/max-leaf-conditions`,
  `@cassioss/no-boolean-dispatch`, `@cassioss/no-lint-suppressions`,
  `@cassioss/no-number-suffix`, `@cassioss/no-filename-number-suffix`,
  `@cassioss/no-undeclared-env-var`, `@cassioss/no-dynamic-env-var`,
  `@cassioss/unicode-guard`) ship from the published
  `@cassioss/eslint-plugin` package (source: `cassiossousa/eslint`), spread
  into the root flat config alongside the `env-example` env-var wiring. The
  filename-suffix `allow` entries (Playwright snapshots, `.devin/hooks.v1.json`,
  `.agents/hills/`) live in `EXTERNAL_CONTRACT_RULES` in `eslintShared.ts`.

Each app is a static frontend deployed as its own Vercel project (Root
Directory = `apps/<app>`). The portfolio deploys publicly; the job tracker
deploys privately - its Vercel project has Deployment Protection → Vercel
Authentication → "All Deployments" enabled, because `VITE_API_KEY` is
inlined into the bundle and must never be reachable without a Vercel login.
Job-tracker build-time env vars (`VITE_API_URL`, `VITE_API_KEY`) are set in
the Vercel dashboard, never committed; locally they live in gitignored
`.env*.local` files (see `apps/job-tracker/.env.example`). The backend API
lives in the separate `career-hub-api` repository.

## Key Features

- Automatic resume generation from project metadata
- Multi-language support
- Accessible and responsive UI
- Dynamic project listing

## Quality

- Unit tests with Jest
- Component tests with @testing-library
- Type-safe codebase with TypeScript
- Linting with ESLint, Oxlint, and Biome; custom rules ship from
  `@cassioss/eslint-plugin`
- `npm run verify-all` runs the full gate suite: fast checks (oxlint, Biome,
  Prettier, secretlint), types, typed ESLint, Jest coverage floors, build,
  bundle budget, dead-code (knip), architecture (dependency-cruiser), and
  the repo invariant gates (duplicate code, vocabulary, data literals,
  regression guards, env vars, API mocks, standards drift, and more).
- Plugin development lives in the separate `cassiossousa/eslint` repo
- Pre-commit hooks fix and format staged files with Oxlint, Biome, and Prettier.
- Pre-push hooks run the `verify-push` suite - fast file-scoped checks plus
  repo gates (types, tree, dead-code, duplicate code, bundle budget, and more)
  within a small time budget; typed ESLint, Jest, and audits stay in CI.
- Pull-request CI runs incremental Stryker mutation tests on changed source files.

## Demo

https://professional-portfolio-mu-gray.vercel.app

## Repository

https://github.com/cassiossousa/career-hub

## Development

```bash
npm install
npm run dev
npm run dev-job-tracker
```

Portfolio content (documents + GitHub-sourced projects) is fetched from the
career-hub-api at runtime, with committed per-locale snapshots under
`apps/professional-portfolio/src/data/` as the offline fallback. To refresh
the snapshots, run `npm run check-export-snapshot` (needs the API
reachable; `--check` verifies freshness).

The Vite dev server proxies `/api` to `http://localhost:8000` by default;
override with `API_PROXY_TARGET`. The backend API lives in the separate
`career-hub-api` repository.
