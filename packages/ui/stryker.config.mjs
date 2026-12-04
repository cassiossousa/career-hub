import baseConfig from '../../config/stryker.base.mjs';

export default {
  ...baseConfig,
  mutate: [
    'components/**/*.{ts,tsx}',
    '!components/**/*.{test,spec}.{ts,tsx}',
    '!**/*.d.ts',
  ],
  // Jest cold-start under 17 parallel runners exceeds the 5s default on
  // Windows - without this every mutant "times out" and the score is fake.
  timeoutMS: 30000,
};
