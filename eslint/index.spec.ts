import type { Linter } from 'eslint';
import plugin from './index';

function recommendedConfigs(): Linter.Config[] {
  const recommended = plugin.configs?.recommended;
  return Array.isArray(recommended) ? (recommended as Linter.Config[]) : [];
}

// eslint-plugin-env-example ships ESM-only; jest runs CJS, so stub it -
// the spec asserts wiring shape, not the plugin's internals.
jest.mock('eslint-plugin-env-example', () => ({
  rules: { 'no-undeclared-env': {} },
}));

describe('@career-hub/eslint-plugin', () => {
  it('exposes all local rules', () => {
    expect(Object.keys(plugin.rules ?? {}).toSorted()).toEqual([
      'no-lint-suppressions',
      'no-long-conditional-chains',
      'no-numeric-suffix',
    ]);
  });

  it('ships a recommended config that enables every rule it exports', () => {
    const enabledRules = recommendedConfigs().flatMap((c) =>
      Object.keys(c.rules ?? {}),
    );
    const localRules = recommendedConfigs().find(
      (c) => c.name === '@career-hub/eslint-plugin/local-rules',
    );
    expect(localRules?.plugins?.['career-hub']).toBeDefined();
    expect(localRules?.rules).toEqual({
      'career-hub/no-long-conditional-chains': 'error',
      'career-hub/no-lint-suppressions': 'error',
    });
    for (const ruleId of Object.keys(plugin.rules ?? {})) {
      expect(enabledRules).toContain(`career-hub/${ruleId}`);
    }
  });

  it('scopes no-numeric-suffix to every linted file, options left to consumers', () => {
    const block = recommendedConfigs().find(
      (c) => c.name === '@career-hub/eslint-plugin/no-numeric-suffix',
    );
    expect(block?.files).toEqual(['**']);
    expect(block?.rules?.['career-hub/no-numeric-suffix']).toBe('error');
  });

  it('bundles the env-example wiring scoped to app sources', () => {
    const envExample = recommendedConfigs().find(
      (c) => c.name === '@career-hub/eslint-plugin/env-example',
    );
    expect(envExample?.plugins?.['env-example']).toBeDefined();
    expect(envExample?.rules).toMatchObject({
      'env-example/no-undeclared-env': 'error',
    });
    expect(envExample?.files?.join(' ')).toContain('apps/*/src/');
  });
});
