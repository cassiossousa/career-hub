// Tests for scripts/check-ui-boundaries.mjs - run with
// `node --test scripts/check-ui-boundaries.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  expectGateFail,
  expectGateOk,
  runGateOnTree,
} from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-ui-boundaries.mjs';

const runGate = (files) => runGateOnTree('ui-bounds-', SCRIPT, files);

const UI_FILE = 'packages/ui/components/Widget.tsx';
const APP_FILE = 'apps/demo/src/features/x/Screen.tsx';

test('pass: clean ui package and clean app imports', () => {
  const result = runGate({
    [UI_FILE]:
      "import { Box } from '@mui/material';\n" +
      "import { useState } from 'react';\n" +
      "import { helper } from './helper';\n",
    'packages/ui/components/helper.ts': 'export const helper = 1;\n',
    [APP_FILE]:
      "import { PageHeader } from '@career-hub/ui/components';\n" +
      "import { useThing } from '../../hooks/useThing';\n",
    'apps/demo/src/hooks/useThing.ts': 'export const useThing = () => 1;\n',
  });
  expectGateOk(result);
  assert.match(result.stdout, /UI boundary check OK/);
});

test('falsification: ui importing zustand fails', () => {
  const result = runGate({
    [UI_FILE]:
      "import { create } from 'zustand';\nexport const s = create();\n",
  });
  expectGateFail(result);
  assert.match(result.stderr, /zustand/);
  assert.match(result.stderr, /app-coupled/);
});

test('falsification: ui importing react-router fails', () => {
  const result = runGate({
    [UI_FILE]:
      "import { useNavigate } from 'react-router-dom';\nexport const n = useNavigate;\n",
  });
  expectGateFail(result);
  assert.match(result.stderr, /react-router-dom/);
});

test('falsification: ui importing a workspace package fails', () => {
  const result = runGate({
    [UI_FILE]: "import { t } from '@career-hub/i18n';\nexport const x = t;\n",
  });
  expectGateFail(result);
  assert.match(result.stderr, /@career-hub\/i18n/);
});

test('falsification: ui importing the @/ app alias fails', () => {
  const result = runGate({
    [UI_FILE]: "import { x } from '@/store';\nexport const y = x;\n",
  });
  expectGateFail(result);
  assert.match(result.stderr, /@\/store/);
});

test('falsification: ui relative import escaping the package fails', () => {
  const result = runGate({
    [UI_FILE]:
      "import { x } from '../../../apps/demo/src/x';\nexport const y = x;\n",
    'apps/demo/src/x.ts': 'export const x = 1;\n',
  });
  expectGateFail(result);
  assert.match(result.stderr, /escapes packages\/ui/);
});

test('pass: package-internal relative imports stay inside the package', () => {
  const result = runGate({
    'packages/ui/pdf/viewer.tsx':
      "import { tokens } from '../theme/tokens';\nexport const v = tokens;\n",
    'packages/ui/theme/tokens.ts': 'export const tokens = {};\n',
  });
  expectGateOk(result);
});

test('falsification: sibling package relative escape fails', () => {
  const result = runGate({
    'packages/i18n/index.ts':
      "import { x } from '../ui/components/Widget';\nexport const y = x;\n",
    [UI_FILE]: 'export const Widget = 1;\n',
  });
  expectGateFail(result);
  assert.match(result.stderr, /escapes packages\/i18n/);
});

test('falsification: app deep-importing ui internals fails', () => {
  const result = runGate({
    [APP_FILE]:
      "import { Widget } from '@career-hub/ui/components/Widget';\nexport const w = Widget;\n",
  });
  expectGateFail(result);
  assert.match(result.stderr, /deep import/);
});

test('falsification: bare @career-hub/ui specifier fails', () => {
  const result = runGate({
    [APP_FILE]:
      "import { Widget } from '@career-hub/ui';\nexport const w = Widget;\n",
  });
  expectGateFail(result);
});

test('falsification: testkit import in production file fails', () => {
  const result = runGate({
    [APP_FILE]:
      "import { fixture } from '@career-hub/ui/testkit';\nexport const f = fixture;\n",
  });
  expectGateFail(result);
  assert.match(result.stderr, /testkit is test scaffolding/);
});

test('pass: testkit import inside a spec file is allowed', () => {
  const result = runGate({
    'apps/demo/src/features/x/Screen.spec.tsx':
      "import { fixture } from '@career-hub/ui/testkit';\n" +
      "import { render } from '@testing-library/react';\n" +
      'test("x", () => render(fixture));\n',
  });
  expectGateOk(result);
});

test('pass: testkit import inside a testkit helper dir is allowed', () => {
  const result = runGate({
    'apps/demo/src/testkit/helpers.ts':
      "import { fixture } from '@career-hub/ui/testkit';\nexport const f = fixture;\n",
  });
  expectGateOk(result);
});

test('falsification: app relative import escaping the app fails', () => {
  const result = runGate({
    [APP_FILE]:
      "import { Widget } from '../../../../../packages/ui/components/Widget';\nexport const w = Widget;\n",
    [UI_FILE]: 'export const Widget = 1;\n',
  });
  expectGateFail(result);
  assert.match(result.stderr, /escapes apps\/demo/);
});

test('pass: app-root tooling files are out of scope', () => {
  const result = runGate({
    'apps/demo/vite.config.ts':
      "import { defineConfig } from 'vite';\nexport default defineConfig({});\n",
    'apps/demo/playwright.config.ts':
      "import { defineConfig } from '@playwright/test';\nexport default defineConfig({});\n",
  });
  expectGateOk(result);
});
