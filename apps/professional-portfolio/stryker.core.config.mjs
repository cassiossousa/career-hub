import baseConfig from './stryker.config.mjs';

export default {
  ...baseConfig,
  // First CI-measured baseline: 80.35 (2026-12-08, 519 mutants; survivors
  // concentrated in services/skills.ts and services/portfolio/*). The old
  // "~92%" comment was aspirational - the dedicated mutation job had never
  // run green. Ratchet upward as tests improve; never lower to pass.
  thresholds: { high: 90, low: 70, break: 75 },
};
