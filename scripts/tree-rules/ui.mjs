// packages/ui (@career-hub/ui) - shared component library. `components/*`
// self-registers new component dirs (e.g. components/ResumePdfViewer/).
export default {
  workspace: 'packages/ui',
  dirs: ['components', 'components/*', 'pdf', 'testkit', 'theme'],
  files: ['*.md', '*.json', '*.cjs', '*.mjs', '**/*.ts', '**/*.tsx'],
  forbid: { dirs: ['utils', 'helpers', 'common', 'misc'], files: [] },
};
