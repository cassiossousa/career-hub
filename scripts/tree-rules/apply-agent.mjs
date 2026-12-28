// apps/apply-agent - local Playwright runner. Single src/ tree; dist/ is
// gitignored build output and never tracked.
export default {
  workspace: 'apps/apply-agent',
  dirs: ['src'],
  files: ['.*', '*.md', '*.json', '*.ts', '*.cjs', '*.mjs', 'src/**/*.ts'],
  forbid: { dirs: ['utils', 'helpers', 'common', 'misc'], files: [] },
};
