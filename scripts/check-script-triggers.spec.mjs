// Tests for scripts/check-script-triggers.mjs - run with
// `node --test scripts/check-script-triggers.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  findUntriggeredChecks,
  inspectScriptTriggers,
  isAutomaticallyTriggeredWorkflow,
} from './check-script-triggers.mjs';
import { runRepoScript } from './spec-helpers.mjs';

const JOB_TRACKER_WORKSPACE = 'job-tracker';
const UI_PACKAGE_WORKSPACE = 'packages-ui';

function check(name, workspace = 'career-hub', scriptPath = '') {
  return { name, workspace, scriptPath };
}

test('verification steps are triggers only when CI runs verify-all', () => {
  const checks = [check('check:in-suite')];
  const verifySteps = [{ name: 'check:in-suite', args: [] }];

  assert.deepEqual(
    findUntriggeredChecks(checks, {
      ciCommands: new Set(['root:verify-all']),
      preCommitCommands: new Set(),
      verifySteps,
      prePushScriptPaths: new Set(),
    }),
    [],
  );
  assert.deepEqual(
    findUntriggeredChecks(checks, {
      ciCommands: new Set(),
      preCommitCommands: new Set(),
      verifySteps,
      prePushScriptPaths: new Set(),
    }),
    ['career-hub:check:in-suite'],
  );
});

test('workspace checks require a matching workspace step or root aggregate', () => {
  const checks = [
    check('check:app-only', JOB_TRACKER_WORKSPACE),
    check('check:shared', UI_PACKAGE_WORKSPACE),
  ];

  assert.deepEqual(
    findUntriggeredChecks(checks, {
      ciCommands: new Set(['root:verify-all']),
      preCommitCommands: new Set(),
      verifySteps: [
        {
          name: 'check:app-only',
          args: ['--workspace', JOB_TRACKER_WORKSPACE],
        },
        { name: 'check:shared', args: [] },
      ],
      prePushScriptPaths: new Set(),
    }),
    [],
  );
});

test('manual scripts are exempt from trigger requirements', () => {
  // MANUAL_SCRIPTS names are on-demand by design: no CI, pre-commit,
  // pre-push, or verify-all trigger is required for them - in any
  // workspace, since the exemption keys on the script name.
  assert.deepEqual(
    findUntriggeredChecks(
      [
        check('check-analyze-bundle'),
        check('check-test', JOB_TRACKER_WORKSPACE),
      ],
      {
        ciCommands: new Set(),
        preCommitCommands: new Set(),
        verifySteps: [],
        prePushScriptPaths: new Set(),
      },
    ),
    [],
  );
});

test('direct CI and pre-push script invocations trigger checks', () => {
  const checks = [
    check('check:ci-only'),
    check('check:push-only', 'career-hub', 'C:\\repo\\scripts\\check-push.mjs'),
  ];

  assert.deepEqual(
    findUntriggeredChecks(checks, {
      ciCommands: new Set(['root:check:ci-only']),
      preCommitCommands: new Set(),
      verifySteps: [],
      prePushScriptPaths: new Set(['C:\\repo\\scripts\\check-push.mjs']),
    }),
    [],
  );
});

test('untriggered scripts are reported in stable workspace/name order', () => {
  const checks = [
    check('check:z'),
    check('check:b', UI_PACKAGE_WORKSPACE),
    check('check:a', JOB_TRACKER_WORKSPACE),
  ];

  assert.deepEqual(
    findUntriggeredChecks(checks, {
      ciCommands: new Set(),
      preCommitCommands: new Set(),
      verifySteps: [],
      prePushScriptPaths: new Set(),
    }),
    ['career-hub:check:z', 'job-tracker:check:a', 'packages-ui:check:b'],
  );
});

test('pre-commit commands and automatic workflow events count as triggers', () => {
  assert.deepEqual(
    findUntriggeredChecks([check('check:pre-commit')], {
      ciCommands: new Set(),
      preCommitCommands: new Set(['root:check:pre-commit']),
      verifySteps: [],
      prePushScriptPaths: new Set(),
    }),
    [],
  );
  assert.equal(isAutomaticallyTriggeredWorkflow('on: push\n'), true);
  assert.equal(
    isAutomaticallyTriggeredWorkflow('on: [push, pull_request]\n'),
    true,
  );
  assert.equal(
    isAutomaticallyTriggeredWorkflow('on:\n  pull_request:\n'),
    true,
  );
  assert.equal(
    isAutomaticallyTriggeredWorkflow('on:\n  workflow_dispatch:\n'),
    false,
  );
});

test('repository trigger check reports an untriggered script', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'script-triggers-'));
  try {
    for (const directory of [
      'apps',
      'packages',
      '.github/workflows',
      '.husky',
    ]) {
      mkdirSync(path.join(root, directory), { recursive: true });
    }
    mkdirSync(path.join(root, '.github', 'workflows', 'nested'));
    writeFileSync(
      path.join(root, 'package.json'),
      JSON.stringify({
        name: 'fixture-root',
        scripts: { 'check-orphan': 'node scripts/orphan.mjs' },
      }),
    );
    writeFileSync(
      path.join(root, '.github', 'workflows', 'manual.yml'),
      'name: manual\non:\n  workflow_dispatch:\n',
    );
    writeFileSync(path.join(root, '.github', 'workflows', 'notes.txt'), '');
    writeFileSync(path.join(root, '.husky', 'pre-commit'), '#!/bin/sh\n');

    const result = inspectScriptTriggers(root);
    assert.equal(result.passed, false);
    assert.match(result.message, /fixture-root:check-orphan/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('repository trigger check passes against the current repository', () => {
  const result = runRepoScript('scripts/check-script-triggers.mjs');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /script triggers: passed/);
});
