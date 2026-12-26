// Agent-oriented rule blocks for the ESLint flat config - curated subsets of
// eslint-plugin-agentlint / llm-core / ai-guard plus core hygiene rules,
// design-token selectors, and the default-export ban. Split from
// eslint.config.ts for the 240-line module cap. Plugin objects are registered
// globally in eslint.config.ts; these blocks only set `rules`.
//
// Overlap policy: one rule per defect class. Rules duplicating existing gates
// are deliberately absent - max-*/complexity (core pack), floating promises +
// unsafe-* (strictTypeChecked), inline disables (@cassioss/no-lint-suppressions),
// secrets (secretlint + check-environment-variables), clones (jscpd), dead code (knip),
// unresolved imports (tsc), a11y (jsx-a11y + axe), React Compiler rules
// (react-hooks recommended-latest).
import {
  APP_SOURCE_FILES,
  BANNED_FIELD_WRAPPER_SELECTOR,
  STORAGE_MESSAGE,
} from './eslintShared';

export const agentRules = [
  {
    // Core hygiene pack (Google gts / Meta fbjs cross-cutting set).
    files: APP_SOURCE_FILES,
    rules: {
      // Loose equality is allowed only for the `== null` / `!= null`
      // undefined-or-null idiom; every other == / != is banned.
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      // console.warn/error stay (they are the repo's only logging surface);
      // log/info/debug/debugger-style noise is banned.
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // Google style: type-only imports must use `import type`.
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'separate-type-imports', prefer: 'type-imports' },
      ],
    },
  },
  {
    // eslint-plugin-llm-core curated subset - LLM anti-patterns not already
    // covered by strictTypeChecked, the complexity pack, or the check-*.mjs
    // gates. See eslint.config.ts header comment for the skip list.
    files: APP_SOURCE_FILES,
    rules: {
      // Dropped after measurement: no-magic-numbers (833 hits concentrated in
      // data/theme files where literals ARE the content - fakeIdentity, theme
      // tokens, mock seeds), no-unknown-parameters/returns/type-aliases and
      // no-unsafe-dictionary-type/no-known-value-widening (fight the repo's
      // boundary-narrowing unknown style; check-data-literals covers the real
      // defect class). Rationale recorded in docs/tooling-effectiveness.md.
      'llm-core/no-llm-artifacts': 'error',
      'llm-core/no-debug-scaffolding': 'error',
      'llm-core/no-commented-out-code': 'error',
      'llm-core/no-weak-randomness-for-secrets': 'error',
      'llm-core/no-chained-type-assertions': 'error',
      'llm-core/no-type-system-bypass': 'error',
      'llm-core/no-type-assertion-any': 'error',
      'llm-core/no-widen-then-assert': 'error',
      'llm-core/prefer-unknown-in-catch': 'error',
      'llm-core/no-async-array-callbacks': 'error',
      'llm-core/no-unbounded-promise-all': 'error',
      'llm-core/uninvoked-array-callback': 'error',
      'llm-core/no-async-promise-executor': 'error',
      'llm-core/prefer-nullish-coalescing': 'error',
      'llm-core/prefer-early-return': 'error',
      'llm-core/consistent-catch-param-name': 'error',
      'llm-core/missing-throw': 'error',
      'llm-core/throw-error-objects': 'error',
      'llm-core/no-dynamic-code-execution': 'error',
      'llm-core/no-incorrect-sort': 'error',
      'llm-core/no-redundant-comments': 'error',
      'llm-core/no-object-parameters': 'error',
      'llm-core/no-any-in-generic': 'error',
    },
  },
  {
    // eslint-plugin-ai-guard curated subset - reliability/catch discipline and
    // AI-slop patterns. Backend-only rules (auth, SQL, CORS, JWT) and rules
    // duplicating other gates are excluded; see header comment.
    files: APP_SOURCE_FILES,
    rules: {
      'ai-guard/no-empty-catch': 'error',
      'ai-guard/no-catch-without-use': 'error',
      'ai-guard/no-catch-log-rethrow': 'error',
      'ai-guard/no-silent-fallback': 'error',
      'ai-guard/no-dead-branch': 'error',
      'ai-guard/no-broad-exception': 'error',
      'ai-guard/no-unsanitized-html': 'error',
      'ai-guard/no-unsafe-deserialize': 'error',
      'ai-guard/no-async-without-await': 'error',
      'ai-guard/no-redundant-await': 'error',
      'ai-guard/no-invisible-unicode': 'error',
      'ai-guard/no-placeholder-implementation': 'error',
    },
  },
  {
    // Test-integrity rules - spec files only. Catches tautological/empty
    // assertions and env-branching tests, the dominant AI test-slop pattern.
    files: [
      'apps/*/src/**/*.spec.ts',
      'apps/*/src/**/*.spec.tsx',
      'apps/*/src/test/**/*.ts',
      'packages/*/**/*.spec.ts',
      'packages/*/**/*.spec.tsx',
    ],
    ignores: ['**/.stryker-tmp/**'],
    rules: {
      'ai-guard/no-tautological-assertion': 'error',
      'ai-guard/no-assertionless-test': 'error',
      'ai-guard/no-test-env-branch': 'error',
    },
  },
  {
    // eslint-plugin-agentlint strict - every interactive JSX element needs a
    // stable selector (data-testid / data-agent-id / id) so browser agents can
    // operate the UI deterministically. Spec/test JSX is exempt: tests assert
    // on rendered output, they are not agent surfaces. almost-apply
    // entrypoints are thin WXT shells outside APP_SOURCE_FILES - included here
    // so future interactive markup there is covered too.
    files: [
      'apps/*/src/**/*.tsx',
      'packages/*/**/*.tsx',
      'apps/almost-apply/entrypoints/**/*.tsx',
    ],
    ignores: [
      '**/*.spec.tsx',
      '**/*.spec.ts',
      'apps/*/src/test/**',
      'packages/*/testkit/**',
    ],
    rules: {
      'agent/require-stable-selector': 'error',
      'agent/no-hover-only-action': 'error',
      'agent/no-css-only-state': 'error',
      'agent/require-semantic-interactive': 'error',
      'agent/no-dynamic-position-instability': 'error',
      'agent/require-action-context': 'error',
      'agent/require-modal-dismiss': 'error',
    },
  },
  {
    // no-restricted-syntax is REPLACED per file, not merged - this block is the
    // single source of truth for non-spec APP_SOURCE_FILES selectors (storage,
    // banned field wrappers, design tokens, randomness, default exports).
    // Spec files get their own re-declared lists in eslintSpecRules.ts, which
    // must stay AFTER this block in eslint.config.ts.
    files: APP_SOURCE_FILES,
    ignores: [
      'apps/*/src/app/storage.ts',
      // packages/ui/theme is the canonical home of raw color literals - the
      // token source itself. Everywhere else must reference theme tokens.
      'packages/ui/theme/**',
      // Legit non-security randomness: fake-identity generator for the
      // extension, and crypto.randomUUID() for React list keys.
      'apps/almost-apply/src/testkit/fakeIdentity.ts',
      'apps/job-tracker/src/components/EntryEditors/entryEditorShared.ts',
      // .d.ts cannot express named-only exports (declare module '*.svg').
      '**/*.d.ts',
      // Test helpers are not production source: svgMock files MUST keep a
      // default export (they stand in for `import logo from './x.svg'` under
      // Jest moduleNameMapper), and helpers may legitimately touch Web
      // Storage / use hex literals for contrast assertions. almost-apply
      // keeps its helpers in src/testkit/ rather than src/test/.
      'apps/*/src/test/**',
      'apps/*/src/testkit/**',
      'packages/*/testkit/**',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.name='localStorage'], MemberExpression[object.name='sessionStorage']",
          message: STORAGE_MESSAGE,
        },
        {
          selector:
            "MemberExpression[property.name='localStorage'], MemberExpression[property.name='sessionStorage']",
          message: STORAGE_MESSAGE,
        },
        BANNED_FIELD_WRAPPER_SELECTOR,
        {
          // Design tokens only - raw hex colors bypass the MUI theme.
          selector:
            'Literal[regex=/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
          message:
            'Raw hex colors are banned outside packages/ui/theme - use theme tokens (palette/sx via theme).',
        },
        {
          // Inline style object literals are banned - use the sx prop or
          // theme tokens. A named CSSProperties const (e.g. the crash
          // fallback in AppErrorBoundary, which must render even when the
          // theme is broken) remains allowed.
          selector:
            "JSXAttribute[name.name='style'] > JSXExpressionContainer > ObjectExpression",
          message:
            'Inline style={{}} literals are banned - use the sx prop, theme tokens, or a named CSSProperties const.',
        },
        {
          selector:
            "CallExpression[callee.object.name='Math'][callee.property.name='random']",
          message:
            'Math.random() is banned in app code - use a seeded/deterministic source or crypto only where non-security.',
        },
        {
          selector:
            "CallExpression[callee.object.name='crypto'][callee.property.name=/^(getRandomValues|randomUUID)$/]",
          message:
            'crypto randomness is banned in app code except the allowlisted non-security uses - do not generate ids/keys/values this way.',
        },
        {
          // Google gts style: named exports only (grep-ability, refactor
          // safety). .d.ts and config files are out of scope by ignores/glob.
          selector: 'ExportDefaultDeclaration',
          message:
            'Default exports are banned - use a named export so imports are greppable and refactor-safe.',
        },
      ],
    },
  },
  {
    // Ambient wall-clock reads are banned in deterministic core modules -
    // domain logic, app config, stores, i18n, and pdf/theme must take time
    // as an argument so specs and SSR stay deterministic. `new Date(value)`
    // stays legal: it constructs from data, it does not read the clock.
    // Presentation layers (components/, features/, mocks/, ui/) legitimately
    // render relative time and are out of scope. The two allowlisted
    // services files capture a single render-time reference at module load
    // by design - impure Date calls are not allowed during render.
    files: [
      'apps/*/src/services/**/*.{ts,tsx}',
      'apps/*/src/app/**/*.{ts,tsx}',
      'apps/*/src/store/**/*.{ts,tsx}',
      'apps/*/src/types/**/*.{ts,tsx}',
      'apps/*/src/i18n/**/*.{ts,tsx}',
      'apps/almost-apply/src/api/**/*.{ts,tsx}',
      'apps/almost-apply/src/boards/**/*.{ts,tsx}',
      'apps/almost-apply/src/fill/**/*.{ts,tsx}',
      'apps/almost-apply/src/messaging/**/*.{ts,tsx}',
      'packages/i18n/**/*.{ts,tsx}',
      'packages/ui/theme/**/*.{ts,tsx}',
      'packages/ui/pdf/**/*.{ts,tsx}',
    ],
    ignores: [
      '**/*.spec.*',
      '**/*.test.*',
      '**/test/**',
      '**/testkit/**',
      // Documented render-time-reference seams - see the file comments.
      'apps/job-tracker/src/services/applicationStaleness.ts',
      'apps/job-tracker/src/services/jobMeta.ts',
      // Token resolver is the render edge: "now" is its input by design.
      'packages/ui/pdf/contentTokens.ts',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.object.name='Date'][callee.property.name='now']",
          message:
            'Date.now() is banned in deterministic core modules - inject the timestamp instead.',
        },
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message:
            'new Date() reads the ambient clock - inject the timestamp instead (new Date(value) stays legal).',
        },
        {
          selector: "CallExpression[callee.name='Date']",
          message:
            'Date() reads the ambient clock - inject the timestamp instead.',
        },
      ],
    },
  },
];
