import { fileURLToPath } from 'node:url';
import { LONG_RUNNING_JOB_TIMEOUT_MS } from '../../../orchestrators/script-orchestrator.mjs';
import {
  formatJobLabel,
  formatJobResult,
  isMainModule,
  runJob,
  runPipeline,
} from '../../../scripts/script-runner.mjs';
import { resolvePlaywrightChromium } from './playwright-chromium.mjs';

const WEB_ROOT = fileURLToPath(new URL('..', import.meta.url));
export function createLighthouseJobs(env, skipBuild) {
  const common = {
    cwd: WEB_ROOT,
    env,
    scope: 'apps/professional-portfolio',
    shell: true,
    streamOutput: true,
    timeoutMs: LONG_RUNNING_JOB_TIMEOUT_MS,
  };
  const jobs = [];
  if (!skipBuild) {
    jobs.push({
      ...common,
      name: 'production build',
      argv: ['npm', 'run', 'build'],
    });
  }
  jobs.push({
    ...common,
    name: 'Lighthouse CI',
    argv: ['npx', 'lhci', 'autorun'],
  });
  return jobs;
}

async function main() {
  const chromePath = resolvePlaywrightChromium();
  const env = { ...process.env };
  if (chromePath) env.CHROME_PATH = chromePath;

  await runPipeline(
    createLighthouseJobs(env, process.argv.includes('--skip-build')),
    {
      run: runJob,
      onStart: (job) => console.log(`> ${formatJobLabel(job)}`),
      onDone: (result) => console.log(formatJobResult(result)),
    },
  );
}

if (isMainModule(import.meta.url)) await main();
