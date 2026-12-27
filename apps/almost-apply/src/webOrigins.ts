// Build-time only (consumed by wxt.config.ts, never bundled): comma-
// separated job-tracker origins allowed to message the extension via
// externally_connectable. Lives under src/ so the env gates see the read.
const DEFAULT_WEB_ORIGINS = 'http://localhost:5174';

export function externallyConnectableMatches(): string[] {
  return (process.env.ALMOST_APPLY_WEB_ORIGINS ?? DEFAULT_WEB_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)
    .map((origin) => `${origin.replace(/\/+$/, '')}/*`);
}
