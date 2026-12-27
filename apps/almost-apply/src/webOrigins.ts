// Build-time allowlist for externally_connectable origins, read by
// wxt.config.ts when generating the manifest. Node-only: never imported
// by extension entrypoints, so `process` is safe here.

const DEFAULT_WEB_ORIGINS = 'http://localhost:5174';

export function webOrigins(): string[] {
  return (process.env.ALMOST_APPLY_WEB_ORIGINS ?? DEFAULT_WEB_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)
    .map((origin) => `${origin.replace(/\/+$/, '')}/*`);
}
