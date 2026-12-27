/**
 * Env-driven config for the apply-agent. `.env` is loaded by main.ts via
 * process.loadEnvFile before loadConfig runs. Reads are literal
 * process.env.X so the env-documentation gate can see them.
 */

import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface AgentConfig {
  apiBaseUrl: string;
  apiKey: string;
  port: number;
  profileDir: string;
  bundlePath: string;
  headless: boolean;
  fillTimeoutMs: number;
}

const DEFAULT_API_BASE_URL = 'https://career-hub-api-401o.onrender.com';
const DEFAULT_PORT = 4783;
const DEFAULT_FILL_TIMEOUT_MIN = 20;

function blankToUndefined(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : value;
}

function parsePort(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_PORT;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`AGENT_PORT must be an integer 1-65535, got "${raw}"`);
  }
  return port;
}

function parseTimeoutMin(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_FILL_TIMEOUT_MIN * 60_000;
  const minutes = Number(raw);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw new Error(
      `AGENT_FILL_TIMEOUT_MIN must be a positive number, got "${raw}"`,
    );
  }
  return minutes * 60_000;
}

// Paths anchor on the entry script (dist/main.mjs, one level under
// apps/apply-agent) rather than import.meta, which ts-jest's CJS
// transform cannot parse. Under jest argv[1] is the jest binary - only
// path strings specs never resolve are affected.
function agentDir(): string {
  return path.dirname(process.argv[1] ?? process.cwd());
}

export function loadConfig(): AgentConfig {
  const apiKey = blankToUndefined(process.env.API_KEY);
  if (!apiKey) {
    throw new Error(
      'API_KEY is not set - copy apps/apply-agent/.env.example to .env and fill it in',
    );
  }
  return {
    apiBaseUrl: (
      blankToUndefined(process.env.API_BASE_URL) ?? DEFAULT_API_BASE_URL
    ).replace(/\/+$/, ''),
    apiKey,
    port: parsePort(blankToUndefined(process.env.AGENT_PORT)),
    profileDir:
      blankToUndefined(process.env.AGENT_PROFILE_DIR) ??
      path.join(os.homedir(), '.almost-apply-agent', 'profile'),
    bundlePath: path.join(
      agentDir(),
      '..',
      '..',
      'almost-apply',
      '.output',
      'agent-fill.iife.js',
    ),
    headless: process.env.AGENT_HEADLESS === 'true',
    fillTimeoutMs: parseTimeoutMin(
      blankToUndefined(process.env.AGENT_FILL_TIMEOUT_MIN),
    ),
  };
}

/** Loads apps/apply-agent/.env if present; missing file is fine. */
export function loadDotEnv(): void {
  const envPath = path.join(agentDir(), '..', '.env');
  if (existsSync(envPath)) process.loadEnvFile(envPath);
}
