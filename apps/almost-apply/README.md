# Almost Apply

Browser extension (Chrome or Firefox, MV3) that drives employer application
wizards - Sólides first - filling every page **up to, never including, the
submit button**. The human always presses submit.

Pairs with `career-hub-api`'s apply-run pipeline: the API inspects a form,
proposes answers, and hands the extension a **fill plan** (canonical answer
slots + per-field proposals). The same plan also powers the copy-paste
answers view in the job-tracker UI.

## How it works

1. In job-tracker, an apply run reaches `ready_for_review`.
2. Click **Fill with extension** (or "Request fill" in the popup) → run moves
   to `awaiting_fill`.
3. Open the Almost Apply popup → **Start fill** → the extension claims the
   run (`POST /api/apply-runs/{id}/fill-claim`), opens the Sólides
   candidatura URL in a tab, and the content script walks the wizard:
   extract visible fields → match canonical slots (EN + pt-BR) → fill safe
   controls → click "Próximo/Continuar" → repeat (max 15 pages).
4. Submit-like buttons (`Enviar`, `Finalizar`, `Candidatar-se`, ...) are never
   clicked. On the last page the extension reports `done` and the run moves
   to `filled`.
5. You review, submit manually in Sólides, then **Mark submitted** in the
   popup or the tracker UI.

Login walls and blockers are reported back to the API (`blocker` on the
fill report) instead of guessing.

## Setup

```bash
npm install
# from the monorepo root:
npm run dev-chrome --workspace almost-apply      # watch mode, auto-opens Chrome
npm run build-chrome --workspace almost-apply    # production build → .output/chrome-mv3
npm run package-extension-chrome --workspace almost-apply # → .output/almost-apply-<version>-chrome.zip
# Firefox equivalents: dev-firefox / build-firefox / package-extension-firefox
```

**Chrome:** `chrome://extensions` → enable **Developer mode** → **Load
unpacked** → select `apps/almost-apply/.output/chrome-mv3`. Chrome shows
`browser_specific_settings` as an unknown-key warning - it's the Firefox
gecko ID and is ignored; safe to ignore.

**Firefox:** load `.output/firefox-mv3` (or the zip) via `about:debugging` →
This Firefox → Load Temporary Add-on.

**Dev mode** (`dev-chrome` / `dev-firefox`) builds to `.output/<browser>-mv3-dev`
and launches a dedicated profile - edits hot-reload, no manual reload needed.

Open the extension's **options page** and set:

- **API base URL** - e.g. `http://localhost:8000`
- **API key** - a career-hub API key with apply-run access

Saving requests host permission for the API origin (required for the
cross-origin fetches).

**Local loop without prod:** run the API + apply worker from the sibling
`career-hub-api` repo (`docker compose --profile apply up -d`), then seed a
demo run with `API_KEY=... python scripts/seed_dev.py` (see its README
"Local apply-fill loop" section). The extension works unchanged against
`http://localhost:8000`.

## Layout

| Path | Purpose |
| --- | --- |
| `entrypoints/background.ts` | Message router: list runs, claim, report, review actions |
| `entrypoints/solides.content.ts` | Sólides content script entry (`*.vagas.solides.com.br`) |
| `entrypoints/greenhouse.content.ts` | Greenhouse content script entry (`job-boards\|boards.greenhouse.io`) |
| `entrypoints/lever.content.ts` | Lever content script entry (`jobs.lever.co`, `/apply` path) |
| `entrypoints/workable.content.ts` | Workable content script entry (`apply.workable.com`) |
| `entrypoints/ashby.content.ts` | Ashby content script entry (`jobs.ashbyhq.com`, `/application` path) |
| `entrypoints/popup/` | Shell only (`main.tsx` + `index.html`) - UI is `src/ui/popup/` |
| `entrypoints/options/` | Shell only - UI is `src/ui/options/` |
| `src/api/` | Typed API client (`client.ts`), settings + active-fill storage, wire types |
| `src/boards/` | Submit-boundary machinery + one dir per board driver (`solides/`, `greenhouse/`, `lever/`, `workable/`, `ashby/`) |
| `src/fill/` | DOM field extraction, slot matching (`rules.json` synced from the API), safe fill actions, wizard navigation |
| `src/messaging/` | `send` runtime-message helper + `aa:report` sender |
| `src/ui/` | `MountRoot.tsx` (theme + `mountRoot`) and the popup/options surfaces |

## Safety invariants

- Never clicks submit-like controls (`isSubmitLike` gate in
  `findNextButton`).
- Bounded: ≤ 15 pages per fill, ≤ ~10 settle retries per page.
- File inputs and unmatched radios are skipped and reported as missed.
- The extension stores only the API key + base URL (`storage.local`) and
  the in-flight fill (`storage.session`); your Sólides session stays in the
  browser - no credentials are stored.
- Per-field outcomes are reported to the API after every page, so a crash
  mid-wizard still leaves a partial report.
- UI uses MUI + the shared `@career-hub/ui` theme (`src/ui/MountRoot.tsx`).
