/**
 * Localhost control server: lists apply-runs, deep-links to /runs/:id,
 * starts fills, and exposes runner state at /status. Plain node:http -
 * the UI is a small inline page, no build step, same-origin only.
 */

import http from 'node:http';
import type { ApplyRun } from '../../almost-apply/src/api/types';
import type { AgentApi } from './api';
import type { FillRunner, FillRunState } from './fillRunner';

export interface ServerDeps {
  api: AgentApi;
  runner: FillRunner;
  port: number;
}

type RouteHandler = (
  deps: ServerDeps,
  res: http.ServerResponse,
  match: RegExpExecArray,
) => void | Promise<void>;

interface Route {
  method: string;
  pattern: RegExp;
  run: RouteHandler;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} - apply-agent</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem auto; max-width: 60rem; padding: 0 1rem; color: #1a1a1a; }
  table { border-collapse: collapse; width: 100%; }
  th, td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid #ddd; }
  .status { padding: 0.75rem 1rem; border: 1px solid #ccc; border-radius: 6px; margin: 1rem 0; font-family: ui-monospace, monospace; font-size: 0.9rem; white-space: pre-wrap; }
  button, a.button { padding: 0.35rem 0.8rem; border: 1px solid #555; border-radius: 4px; background: #fff; color: #1a1a1a; cursor: pointer; text-decoration: none; display: inline-block; }
  .error { color: #a00; }
</style>
</head>
<body>
<h1>apply-agent</h1>
${body}
</body>
</html>`;
}

function statusPanel(): string {
  return `<div id="status" class="status">loading…</div>
<script>
async function poll() {
  try {
    const res = await fetch('/status');
    const s = await res.json();
    document.getElementById('status').textContent = JSON.stringify(s, null, 2);
  } catch (e) {
    document.getElementById('status').textContent = 'status unavailable: ' + e;
  }
}
poll();
setInterval(poll, 2000);
</script>`;
}

function sendHtml(res: http.ServerResponse, html: string): void {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

function sendJson(
  res: http.ServerResponse,
  status: number,
  body: unknown,
): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isTerminalStatus(status: FillRunState['status']): boolean {
  return (
    status === 'done' ||
    status === 'blocked' ||
    status === 'error' ||
    status === 'timeout'
  );
}

function renderRunRow(run: ApplyRun): string {
  return `<tr>
<td>${run.id}</td>
<td>${escapeHtml(run.status)}</td>
<td>${escapeHtml(run.provider)}</td>
<td>${run.attempt}</td>
<td>${escapeHtml(run.createdAt)}</td>
<td><a class="button" href="/runs/${run.id}">Open</a></td>
</tr>`;
}

async function indexRoute(
  deps: ServerDeps,
  res: http.ServerResponse,
): Promise<void> {
  const { runs } = await deps.api.listRuns();
  const rows = runs.map(renderRunRow).join('');
  const empty = rows === '' ? '<tr><td colspan="6">no runs</td></tr>' : rows;
  sendHtml(
    res,
    page(
      'runs',
      `<h2>Apply runs</h2>
<p>Local fill driver - real Chrome, never submits. The extension remains the ambient option.</p>
${statusPanel()}
<table>
<thead><tr><th>id</th><th>status</th><th>provider</th><th>attempt</th><th>created</th><th></th></tr></thead>
<tbody>${empty}</tbody>
</table>`,
    ),
  );
}

function statusRoute(deps: ServerDeps, res: http.ServerResponse): void {
  sendJson(res, 200, deps.runner.getState());
}

async function detailRoute(
  deps: ServerDeps,
  res: http.ServerResponse,
  match: RegExpExecArray,
): Promise<void> {
  const runId = Number(match[1]);
  const state = deps.runner.getState();
  const busy = state.status !== 'idle' && !isTerminalStatus(state.status);
  const startButton = busy
    ? '<p>a fill is already running</p>'
    : `<button onclick="startFill(${runId})">Start fill</button>
<script>
async function startFill(id) {
  const res = await fetch('/runs/' + id + '/start', { method: 'POST' });
  if (!res.ok) { alert('start failed: ' + res.status); return; }
  location.reload();
}
</script>`;

  let detail = '';
  try {
    const plan = await deps.api.getPlan(runId);
    detail = `<dl>
<dt>status</dt><dd>${escapeHtml(plan.run.status)}</dd>
<dt>provider</dt><dd>${escapeHtml(plan.run.provider)}</dd>
<dt>apply URL</dt><dd><a href="${escapeHtml(plan.applyUrl)}" rel="noreferrer">${escapeHtml(plan.applyUrl)}</a></dd>
</dl>`;
  } catch (error) {
    detail = `<p class="error">could not load fill plan: ${escapeHtml(errorMessage(error))}</p>`;
  }

  sendHtml(
    res,
    page(
      `run ${runId}`,
      `<p><a href="/">&larr; all runs</a></p>
<h2>Run ${runId}</h2>
${detail}
<h3>Fill</h3>
${startButton}
${statusPanel()}`,
    ),
  );
}

function startFillRoute(
  deps: ServerDeps,
  res: http.ServerResponse,
  match: RegExpExecArray,
): void {
  const runId = Number(match[1]);
  const state = deps.runner.getState();
  if (state.status !== 'idle' && !isTerminalStatus(state.status)) {
    sendJson(res, 409, { error: `a fill is already ${state.status}` });
    return;
  }
  void deps.runner.start(runId);
  sendJson(res, 202, { ok: true, runId });
}

const ROUTES: Route[] = [
  { method: 'GET', pattern: /^\/$/, run: indexRoute },
  { method: 'GET', pattern: /^\/status$/, run: statusRoute },
  { method: 'GET', pattern: /^\/runs\/(\d+)$/, run: detailRoute },
  {
    method: 'POST',
    pattern: /^\/runs\/(\d+)\/start$/,
    run: startFillRoute,
  },
];

async function handle(
  deps: ServerDeps,
  req: http.IncomingMessage,
  res: http.ServerResponse,
): Promise<void> {
  const path = new URL(req.url ?? '/', 'http://127.0.0.1').pathname;
  for (const route of ROUTES) {
    const match = route.pattern.exec(path);
    if (route.method === req.method && match !== null) {
      await route.run(deps, res, match);
      return;
    }
  }
  sendJson(res, 404, { error: 'not found' });
}

export function startServer(deps: ServerDeps): http.Server {
  const server = http.createServer((req, res) => {
    void handle(deps, req, res).catch((error: unknown) => {
      sendJson(res, 500, { error: errorMessage(error) });
    });
  });
  server.listen(deps.port, '127.0.0.1');
  return server;
}

export function serverPort(server: http.Server): number {
  const address = server.address();
  return typeof address === 'object' && address !== null ? address.port : 0;
}
