import { defineConfig } from 'wxt';

// Fixed manifest `key` pins the Chrome extension ID to
// dgaifoepokciogppkichfcbmklfcpgah on every install, so the job-tracker web
// app can address it via externally_connectable. Regenerate both together
// if the key ever changes.
const MANIFEST_KEY =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEArhvhUhhGKuPilpIwRr9TXhhmoqPPAtEyhkz52g6mOxpUKKJgw/QGxMy6DhPdL97d0fZztb4ehnjAShnOBEOiIxcyslQG75M9Nkni0D+KmDkgIRJerWFp0w+OizP83PGDLNOR4ChhXlkh0FhseOBTpx5ejcZgPrlA7zR1zxxyNx4uBhAZJ/rUBiA7RZAEVeiQnZhBpN0KXcrE2SjPtgTA5e7Ri0P4/CfJLGT6V+3WyuJj9Mvta4CDKOKx7D2YaGx7PhZK6iHVpCrVzlpYxu2jchI8+stXKuqgjiexC4zeDPXRs+apcjhsVEu7WkQHA+H5TT/WERxCbKiJ6za3X0AjNwIDAQAB';

// Origins allowed to message the extension (chrome.runtime.sendMessage from
// the job-tracker SPA). Comma-separated; build-time only, never shipped to
// the extension at runtime. The env read lives here (not under src/) because
// wxt.config.ts is build tooling - the env-example gate covers it via its
// own files entry.
const DEFAULT_WEB_ORIGINS = 'http://localhost:5174';
const WEB_ORIGINS = (
  process.env.ALMOST_APPLY_WEB_ORIGINS ?? DEFAULT_WEB_ORIGINS
)
  .split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0)
  .map((origin) => `${origin.replace(/\/+$/, '')}/*`);

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: 'Almost Apply',
    description:
      'Fills employer application wizards from your job tracker up to the submit button. You always press submit yourself.',
    permissions: ['storage'],
    // `key` + externally_connectable are Chrome-only; Firefox ignores
    // web-triggered fills (the popup remains the launcher there) and uses
    // the gecko id instead.
    ...(browser === 'chrome'
      ? {
          key: MANIFEST_KEY,
          ...(WEB_ORIGINS.length > 0
            ? { externally_connectable: { matches: WEB_ORIGINS } }
            : {}),
        }
      : {}),
    // The API origin is user-configured; the options page requests host
    // access for it at runtime via optional_host_permissions.
    optional_host_permissions: ['http://*/*', 'https://*/*'],
    browser_specific_settings: {
      gecko: {
        id: 'almost-apply@localhost',
        strict_min_version: '121.0',
      },
    },
  }),
});
