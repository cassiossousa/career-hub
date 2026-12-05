---

title: professional-portfolio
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
summary:
- Developer portfolio built with React, TypeScript, and Vite
- Automatically generates a resume filled with highlighted GitHub projects' metadata
- Browser-based resume printing and PDF export
highlights:
- Automated resume generation
- Accessible, responsive UI
- GitHub-driven project metadata

---

# Professional Portfolio

Developer portfolio built with React, TypeScript, Vite, and Material UI. Content is served by the job-tracker API, with committed per-locale snapshots as the offline fallback.

## Project Summary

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
- `apps/job-tracker` contains the React/Vite job tracker app (work in progress).
- `apps/professional-portfolio/src/data` holds the committed per-locale
  content snapshots used as the offline fallback.
- `scripts` contains repository maintenance and gate tooling.
- `apps/*` and `packages/*` are npm workspace boundaries for future API,
  background-worker, and shared packages.

Each app is a static frontend deployed as its own Vercel project (Root
Directory = `apps/<app>`). The portfolio deploys publicly; the job tracker
deploys privately - its Vercel project has Deployment Protection → Vercel
Authentication → "All Deployments" enabled, because `VITE_API_KEY` is
inlined into the bundle and must never be reachable without a Vercel login.
Job-tracker build-time env vars (`VITE_API_URL`, `VITE_API_KEY`) are set in
the Vercel dashboard, never committed; locally they live in gitignored
`.env*.local` files (see `apps/job-tracker/.env.example`). The backend API
lives in a separate repository.

## Key Features

- Automatic resume generation from project metadata
- Multi-language support
- Accessible and responsive UI
- Dynamic project listing

## Quality

- Unit tests with Jest
- Component tests with @testing-library
- Type-safe codebase with TypeScript
- Linting with ESLint, Oxlint, and Biome
- `npm run verify-all` runs lint, formatting, type, test, build, dead-code, React-bloat, and architecture checks
- Pre-commit hooks fix and format staged files with Oxlint, Biome, and Prettier.
- Pre-push hooks run TypeScript, Knip, React-bloat, and architecture checks.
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
job-tracker-api at runtime, with committed per-locale snapshots under
`apps/professional-portfolio/src/data/` as the offline fallback. To refresh
the snapshots, run `npm run check-export-snapshot` (needs the API
reachable; `--check` verifies freshness).

The Vite dev server proxies `/api` to `http://localhost:8000` by default;
override with `API_PROXY_TARGET`. The backend API lives in a separate
repository.
