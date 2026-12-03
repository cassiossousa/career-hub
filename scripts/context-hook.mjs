#!/usr/bin/env node
// .agents/context lifecycle hook - career-hub implementation.
// Wired for SessionStart, PostCompaction, PostToolUse, Stop, and SessionEnd:
// PostToolUse only writes the unsurveyed-edits flag (silent), and the Stop
// nudge fires solely once the tree is clean and fully pushed - the very end
// of the work, never mid-task. UserPromptSubmit stays retired. Always exits
// 0; any internal failure is silent so hooks never break a session.
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';

const WRITE_TOOLS = new Set(['write', 'edit', 'apply_patch', 'notebook_edit']);

const projectDir = process.env.DEVIN_PROJECT_DIR || process.cwd();
const contextDir = join(projectDir, '.agents', 'context');
const runtimeDir = join(contextDir, '.runtime');
const indexFile = join(contextDir, 'index.md');
const flagFile = join(runtimeDir, 'unsurveyed-edits');

function emit(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

function bail() {
  process.exit(0);
}

function git(args) {
  try {
    return execFileSync('git', args, {
      cwd: projectDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}

// When the global dispatcher (%APPDATA%/devin/config.json) already routes to
// this script, the per-repo .devin/hooks.v1.json copy must stay silent or the
// context would be injected twice. DEVIN_CONTEXT_HOOK=global marks dispatch.
// Candidate global-dispatcher config paths: %APPDATA%/devin (Windows) and
// ~/.config/devin (POSIX) under each of USERPROFILE/HOME when set.
function configCandidates() {
  const bases = [
    process.env.APPDATA,
    process.env.USERPROFILE && join(process.env.USERPROFILE, '.config'),
    process.env.HOME && join(process.env.HOME, '.config'),
  ].filter(Boolean);
  return bases.map((base) => join(base, 'devin', 'config.json'));
}

function configMentionsHook(file) {
  try {
    const text = readFileSync(file, 'utf8');
    return text.includes('context-hook') || text.includes('context_hook');
  } catch {
    // missing/unreadable config - keep checking
    return false;
  }
}

function deferToGlobal() {
  if (process.env.DEVIN_CONTEXT_HOOK === 'global') return false;
  return configCandidates().some(configMentionsHook);
}

function areaFiles() {
  try {
    return readdirSync(contextDir).filter(
      (f) => f.endsWith('.md') && f !== 'index.md',
    );
  } catch {
    return [];
  }
}

function lastReviewedSha(file) {
  try {
    const head = readFileSync(join(contextDir, file), 'utf8').slice(0, 4000);
    const m = head.match(/^last-reviewed:\s*([0-9a-f]{7,40})\s*$/im);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function commitsBehind(sha) {
  const out = git(['rev-list', '--count', `${sha}..HEAD`]);
  if (out === null) return null;
  const n = Number.parseInt(out, 10);
  return Number.isNaN(n) ? null : n;
}

function staleness() {
  const head = git(['rev-parse', 'HEAD']);
  const rows = [];
  let maxBehind = 0;
  for (const f of areaFiles()) {
    const sha = lastReviewedSha(f);
    if (!sha) {
      rows.push(`- \`${f}\` - no last-reviewed marker`);
      continue;
    }
    const behind = commitsBehind(sha);
    if (behind !== null) maxBehind = Math.max(maxBehind, behind);
    rows.push(
      `- \`${f}\` - reviewed at \`${sha.slice(0, 8)}\`${
        behind === null ? '' : `, ${behind} commit(s) behind HEAD`
      }`,
    );
  }
  return { head, maxBehind, rows };
}

function handleInject(event) {
  let index;
  try {
    index = readFileSync(indexFile, 'utf8').trim();
  } catch {
    return;
  }
  const { maxBehind, rows } = staleness();
  const context = [
    '## Agent context (auto-injected from .agents/context/)',
    '',
    index,
    '',
    `Freshness (HEAD vs last scout review${maxBehind > 0 ? ` - ${maxBehind} commit(s) behind` : ''}):`,
    ...rows,
    '',
    'Protocol: read the relevant area file under .agents/context/ before editing that area. The scout refreshes these files - run /context-scout after meaningful changes.',
  ].join('\n');
  emit({
    hookSpecificOutput: { hookEventName: event, additionalContext: context },
  });
}

function editedFilePath(payload) {
  const input = payload.tool_input ?? {};
  return String(input.file_path ?? input.path ?? '').replace(/\\/g, '/');
}

function handlePostToolUse(payload) {
  if (!WRITE_TOOLS.has(payload.tool_name || '')) return;
  if (editedFilePath(payload).includes('/.agents/context/')) return;
  try {
    mkdirSync(runtimeDir, { recursive: true });
    writeFileSync(flagFile, '1\n');
  } catch {
    // runtime state is best-effort
  }
}

// The Stop nudge only fires once the work is truly finished: clean working
// tree AND no unpushed commits (@{u}..HEAD == 0). Mid-task stops stay silent
// and do not consume the once-per-prompt marker.
function cleanAndPushed() {
  const status = git(['status', '--porcelain']);
  if (status === null || status !== '') return false;
  return git(['rev-list', '--count', '@{u}..HEAD']) === '0';
}

function handleStop(payload) {
  if (payload.stop_hook_active) return;
  if (!existsSync(flagFile)) return;
  if (!cleanAndPushed()) return;
  const promptId = String(payload.prompt_id || 'unknown').replace(
    /[^a-zA-Z0-9_-]/g,
    '_',
  );
  const blockedFile = join(runtimeDir, `blocked-${promptId}`);
  try {
    mkdirSync(runtimeDir, { recursive: true });
    writeFileSync(blockedFile, '1\n', { flag: 'wx' });
  } catch {
    return; // already nudged for this prompt
  }
  emit({
    decision: 'block',
    reason:
      'Code changed this session but .agents/context/ has not been scouted. Invoke the /context-scout skill (runs the scout subagent) to refresh project context before stopping. If the changes are trivial, the scout may clear the flag without content edits.',
  });
}

function handleSessionEnd() {
  try {
    rmSync(runtimeDir, { recursive: true, force: true });
  } catch {
    // best-effort cleanup
  }
}

function readPayload() {
  let raw = '';
  try {
    raw = readFileSync(0, 'utf8');
  } catch {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const HANDLERS = {
  SessionStart: (payload) => handleInject(payload.hook_event_name),
  PostCompaction: (payload) => handleInject(payload.hook_event_name),
  PostToolUse: handlePostToolUse,
  Stop: handleStop,
  SessionEnd: handleSessionEnd,
};

function main() {
  const payload = readPayload();
  if (!payload || !existsSync(contextDir) || deferToGlobal()) bail();
  const handler = HANDLERS[payload.hook_event_name];
  if (handler) handler(payload);
  bail();
}

try {
  main();
} catch {
  bail();
}
