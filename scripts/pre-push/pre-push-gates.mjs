// Repo-wide gate definitions for pre-push-check.mjs. All measured <5s each
// on Windows; run in parallel. Deliberately excludes anything >~5s or
// anything that builds - heavy gates stay in verify-all/CI.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { LONG_RUNNING_JOB_TIMEOUT_MS } from '../../orchestrators/script-orchestrator.mjs';

const JOB_TRACKER_APP = 'job-tracker';

function toolchainGates(nm, script) {
  return [
    {
      name: 'types (tsc -b)',
      argv: [process.execPath, nm('typescript', 'bin', 'tsc'), '-b'],
      // The committed worktree has no tsbuildinfo, so this is always a cold
      // full build - under parallel gate load it exceeds the 2min default.
      timeoutMs: LONG_RUNNING_JOB_TIMEOUT_MS,
    },
    {
      name: 'case-sensitivity',
      argv: [
        process.execPath,
        nm('git-detect-case-change', 'dist', 'index.cjs'),
        '--check',
      ],
    },
    {
      name: 'tree-structure',
      argv: [process.execPath, script('scripts', 'check-tree.mjs')],
    },
    {
      name: 'env-vars',
      argv: [
        process.execPath,
        script('scripts', 'check-environment-variables.mjs'),
      ],
    },
    {
      name: 'api-mocks',
      argv: [
        process.execPath,
        script('apps', JOB_TRACKER_APP, 'scripts', 'check-api-mocks.mjs'),
      ],
    },
    {
      name: 'mock-contract',
      argv: [
        process.execPath,
        script('apps', JOB_TRACKER_APP, 'scripts', 'check-mock-contract.mjs'),
      ],
    },
  ];
}

function scriptCheckGatesFirst(script) {
  return [
    {
      name: 'vocab',
      argv: [process.execPath, script('scripts', 'check-vocabulary.mjs')],
    },
    {
      name: 'data-literals',
      argv: [process.execPath, script('scripts', 'check-data-literals.mjs')],
    },
  ];
}

function scriptCheckGatesSecond(script) {
  return [
    {
      name: 'orchestration',
      argv: [
        process.execPath,
        script('scripts', 'check-script-orchestration.mjs'),
      ],
    },
    {
      name: 'script-triggers',
      argv: [process.execPath, script('scripts', 'check-script-triggers.mjs')],
    },
    {
      name: 'ui-boundaries',
      argv: [process.execPath, script('scripts', 'check-ui-boundaries.mjs')],
    },
    {
      name: 'standards-drift',
      argv: [
        process.execPath,
        script('.standards', 'sync', 'sync-standards.mjs'),
        'check',
      ],
    },
  ];
}

function scriptCheckGates(script) {
  return [...scriptCheckGatesFirst(script), ...scriptCheckGatesSecond(script)];
}

function jscpdGate(nm) {
  return {
    name: 'clones (jscpd)',
    argv: [
      process.execPath,
      nm('jscpd', 'run-jscpd.js'),
      'apps/professional-portfolio/src',
      'apps/professional-portfolio/scripts',
      'apps/job-tracker/src',
      'apps/job-tracker/scripts',
      'apps/almost-apply/src',
      'apps/almost-apply/scripts',
      'packages/ui/components',
      'packages/ui/pdf',
      'packages/ui/testkit',
      'packages/ui/theme',
      'packages/i18n',
      'scripts',
      'orchestrators',
      '--min-lines',
      '5',
      '--min-tokens',
      '40',
      // Keep in sync with standards.config.json -> gateConfig.duplicateCode:
      // specs, e2e, and generated artifacts are exempt from clone checks.
      '--ignore',
      '**/services/api/generated/**',
      '--ignore',
      '**/data/portfolio.snapshot.*.json',
      '--ignore',
      '**/*.spec.*',
      '--ignore',
      '**/e2e/**',
      '--ignore',
      '**/src/test/**',
      '--ignore',
      '**/test-results/**',
      '--ignore',
      '**/playwright-report/**',
      '--reporters',
      'console',
      '--exit-code',
      '1',
    ],
  };
}

function bloatGate(script) {
  return {
    name: 'bloat (depcruise)',
    argv: [
      process.execPath,
      script(
        'apps',
        'professional-portfolio',
        'scripts',
        'check-react-bundle-size.mjs',
      ),
    ],
  };
}

function contractGates(root, apiRepoRoot) {
  const script = (...parts) => path.join(root, ...parts);
  const node = process.execPath;
  return [
    {
      name: 'api-contract-source',
      argv: [
        node,
        script('apps', JOB_TRACKER_APP, 'scripts', 'sync-api-contract.mjs'),
        '--check',
        '--api-repo',
        apiRepoRoot,
      ],
    },
    {
      name: 'slot-rules-source',
      argv: [
        node,
        script('apps', 'almost-apply', 'scripts', 'sync-slot-rules.mjs'),
        '--check',
        '--api-repo',
        apiRepoRoot,
      ],
    },
  ];
}

export function repoGates(
  root,
  apiRepoRoot = path.resolve(root, '..', 'career-hub-api'),
) {
  const nm = (...parts) => path.join(root, 'node_modules', ...parts);
  const script = (...parts) => path.join(root, ...parts);
  const gates = [
    ...toolchainGates(nm, script),
    ...scriptCheckGates(script),
    jscpdGate(nm),
    bloatGate(script),
    ...contractGates(root, apiRepoRoot),
  ];
  // A gate whose script file is absent from the checked tree references
  // code that was never committed - skip it rather than check the working
  // tree's copy or fail on a file the push does not contain.
  return gates
    .map((gate) => ({ ...gate, cwd: root, scope: 'repo-wide' }))
    .filter(
      (gate) =>
        !path.isAbsolute(gate.argv[1]) ||
        gate.argv[1].includes(`${path.sep}node_modules${path.sep}`) ||
        existsSync(gate.argv[1]),
    );
}
