// Jest stub for src/app/env.ts — the real module reads import.meta.env,
// which ts-jest cannot execute (see jest.config.cjs moduleNameMapper).
export const apiBaseUrl = 'http://localhost:8000';
