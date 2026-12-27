import { existsSync } from 'node:fs';
import { createAgentApi } from './api';
import { loadConfig, loadDotEnv } from './config';
import { createFillRunner } from './fillRunner';
import { serverPort, startServer } from './server';

loadDotEnv();
const config = loadConfig();

if (!existsSync(config.bundlePath)) {
  console.error(`fill bundle missing: ${config.bundlePath}`);
  console.error(
    'build it first: npm run build:agent-bundle --workspace almost-apply',
  );
  process.exit(1);
}

const api = createAgentApi({
  apiBaseUrl: config.apiBaseUrl,
  apiKey: config.apiKey,
});
const runner = createFillRunner({
  api,
  profileDir: config.profileDir,
  bundlePath: config.bundlePath,
  headless: config.headless,
  fillTimeoutMs: config.fillTimeoutMs,
});
const server = startServer({ api, runner, port: config.port });
server.on('listening', () => {
  process.stdout.write(
    `apply-agent listening on http://127.0.0.1:${serverPort(server)}\n`,
  );
  process.stdout.write(
    'headed Chrome opens per fill - log into Solides once in that profile\n',
  );
});
