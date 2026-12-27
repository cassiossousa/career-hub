#!/usr/bin/env node
/**
 * Bundles the fill engine for the apply-agent Playwright runner:
 * entry src/agent/fillEntry.ts, `wxt/browser` aliased to the agent shim,
 * IIFE for addInitScript injection. Output .output/agent-fill.iife.js.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

await build({
  entryPoints: [path.join(ROOT, 'src', 'agent', 'fillEntry.ts')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'chrome100',
  minify: true,
  alias: {
    'wxt/browser': path.join(ROOT, 'src', 'agent', 'browserShim.ts'),
  },
  outfile: path.join(ROOT, '.output', 'agent-fill.iife.js'),
  logLevel: 'info',
});
