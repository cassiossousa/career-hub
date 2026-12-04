import baseConfig from '../../config/stryker.base.mjs';

export default {
  ...baseConfig,
  ignorePatterns: [
    ...baseConfig.ignorePatterns,
    '.lighthouseci/**',
    '.memlab/**',
  ],
};
