import baseConfig from './stryker.config.mjs';

export default {
  ...baseConfig,
  // Baseline pending first full run - ratchet upward as tests improve.
  thresholds: { high: 80, low: 60, break: 50 },
};
