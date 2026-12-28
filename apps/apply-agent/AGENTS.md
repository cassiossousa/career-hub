# AGENTS.md - apps/apply-agent

Local Playwright runner that replaces the browser extension as the
deliberate per-run fill driver. Every rule in the root `AGENTS.md` still
applies.

## What it is

A Node http server (default `http://127.0.0.1:4783`) that claims
apply-runs from career-hub-api (`fill-claim`/`fill-report`, same contract
as the extension), launches real Chrome via `playwright-core`
(`channel: 'chrome'`, dedicated persistent profile under
`~/.almost-apply-agent/profile`), injects the almost-apply fill engine
bundle (`apps/almost-apply/.output/agent-fill.iife.js`, built by
`npm run build:agent-bundle --workspace almost-apply`) via
`page.addInitScript`, and lets the unchanged engine fill the wizard.

## Hard rules

- **NEVER submit.** The fill engine enforces this in-page; the agent adds
  no click paths of its own.
- **API key stays local.** `API_KEY` lives in `apps/apply-agent/.env`
  (gitignored) - never commit it, never send it anywhere but
  `API_BASE_URL`.
- **Profile stays local.** Chrome profile/cookies live in
  `AGENT_PROFILE_DIR` outside the repo.
- Server binds `127.0.0.1` only; the control page is same-origin.

## Layout

- `src/config.ts` - env loading (`.env` via `process.loadEnvFile`) + typed config.
- `src/api.ts` - thin wrapper over `apps/almost-apply/src/api/client.ts` (pure fetch, wxt-free at runtime).
- `src/fillRunner.ts` - claim -> launch -> exposeFunction bridges -> goto -> terminal report. Injectable deps for specs.
- `src/server.ts` - `node:http` control UI (`/`, `/runs/:id`, `POST /runs/:id/start`, `GET /status`).
- `src/main.ts` - entry: config -> api -> runner -> server.

## Commands

- `npm run build:agent-bundle --workspace almost-apply` - REQUIRED before `start` (produces the IIFE the runner injects).
- `npm run build --workspace apply-agent` - esbuild bundle to `dist/main.mjs` (playwright-core external).
- `npm run start --workspace apply-agent` - serve the control page.
- `npm run check-test --workspace apply-agent` / `check-types` - gates.
- `npm run check-mutation-core --workspace apply-agent` / `check-mutation-diff` - Stryker gates (`stryker.config.mjs` + `stryker.core.config.mjs`); core scope excludes `src/main.ts` (unspec'd entrypoint).

## Pitfalls

- `channel: 'chrome'` needs real Chrome installed; there is no bundled browser download.
- The bridge globals are `window.aaGetActiveFill` / `window.aaReport` (exposeFunction) and `window.almostApplyStartFill` (bundle entry) - keep names in sync with `apps/almost-apply/src/agent/browserShim.ts`.
- One fill at a time: `POST /runs/:id/start` returns 409 while a run is active.
