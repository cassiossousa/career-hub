// packages/i18n (@career-hub/i18n) - intentionally flat: every module lives
// at the package root, so any subdirectory is a violation by construction.
export default {
  workspace: 'packages/i18n',
  dirs: [],
  files: ['*.md', '*.json', '*.cjs', '*.mjs', '*.ts', '*.tsx'],
  forbid: { dirs: ['utils', 'helpers', 'common', 'misc'], files: [] },
};
