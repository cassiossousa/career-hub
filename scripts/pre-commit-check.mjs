#!/usr/bin/env node
// Pre-commit hook with auto-prioritization for failed checks

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractFailedJobs,
  saveFailedJobs,
} from '../orchestrators/auto-prioritize.mjs';
import { createLogger } from './logger.mjs';

const log = createLogger('pre-commit');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAILED_LOG = path.join(ROOT, '.pre-commit-failed.log');

function runLintStaged() {
  try {
    execFileSync('npm', ['run', 'lint-staged'], {
      cwd: ROOT,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    return { success: true, failedJobs: [] };
  } catch (error) {
    // Extract failed jobs from error output
    const failedJobs = extractFailedJobs(FAILED_LOG);
    return { success: false, failedJobs, error };
  }
}

function main() {
  // Check for previously failed jobs
  const previousFailures = extractFailedJobs(FAILED_LOG);
  if (previousFailures.length > 0) {
    log.info(`Previous failures detected: ${previousFailures.join(', ')}`);
    log.info('Running lint-staged with priority on failed checks...');
  }

  const result = runLintStaged();

  if (result.success) {
    // Clear failed log on success
    saveFailedJobs(FAILED_LOG, []);
    log.info('pre-commit checks passed');
  } else {
    // Save failed jobs for next run
    const failedJobs =
      result.failedJobs.length > 0 ? result.failedJobs : ['lint-staged'];
    saveFailedJobs(FAILED_LOG, failedJobs);
    log.error(`pre-commit checks failed: ${failedJobs.join(', ')}`);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main();
}
