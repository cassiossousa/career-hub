// Step lists use `name` or `name|arg|arg...`; a literal `--` forwards flags
// to the package script using npm's normal argument convention.
const ALL_STEP_LIST =
  'check-fast check-prettier check-types check-lint check-case-sensitivity check-tree check-environment-variables ' +
  'check-translation-usage check-scripts ' +
  'check-coverage|--|--runInBand check-coverage|--workspace|@career-hub/ui ' +
  'check-coverage|--workspace|@career-hub/i18n check-coverage|--workspace|almost-apply ' +
  'check-diff-coverage build check-bundle-budget check-dead-code check-react-bundle-size ' +
  'check-architecture check-duplicate-code check-dependency-versions check-vocabulary check-lint-suppressions check-logical-or-chains ' +
  'check-data-literals check-new-code-tests check-ascii check-api-mocks ' +
  'check-mock-contract check-secrets check-supply-chain ' +
  'check-script-orchestration check-production-dependencies';

const PUSH_STEP_LIST =
  'check-fast check-prettier check-types check-lint check-case-sensitivity check-tree check-environment-variables ' +
  'check-translation-usage check-api-mocks check-mock-contract check-dead-code check-react-bundle-size ' +
  'check-architecture check-duplicate-code check-dependency-versions check-vocabulary check-lint-suppressions check-logical-or-chains ' +
  'check-data-literals check-new-code-tests check-ascii check-scripts ' +
  'build check-bundle-budget check-script-orchestration';

function parseSteps(list) {
  const steps = list.split(' ').map((token) => {
    const [name, ...args] = token.split('|');
    return { name, args, id: `${name}|${args.join('|')}` };
  });
  const buildId = steps.find((step) => step.name === 'build')?.id;
  const coverageIds = steps
    .filter(
      (step) => step.name === 'check-scripts' || step.name === 'check-coverage',
    )
    .map((step) => step.id);
  return steps.map((step) => {
    const dependsOn =
      step.name === 'check-bundle-budget' && buildId
        ? [buildId]
        : step.name === 'check-diff-coverage'
          ? coverageIds
          : [];
    return dependsOn.length > 0 ? { ...step, dependsOn } : step;
  });
}

export const VERIFY_ALL_STEPS = parseSteps(ALL_STEP_LIST);
export const VERIFY_PUSH_STEPS = parseSteps(PUSH_STEP_LIST);
export const VERIFY_AGENT_STEPS = parseSteps(
  'check-fast check-tree check-types',
);

export const VERIFY_SUITES = {
  all: VERIFY_ALL_STEPS,
  push: VERIFY_PUSH_STEPS,
  agent: VERIFY_AGENT_STEPS,
};

export function stepLabel(step) {
  return step.args.length > 0
    ? `npm run ${step.name} ${step.args.join(' ')}`
    : `npm run ${step.name}`;
}
