import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifestVersion: 3,
  manifest: {
    name: 'Almost Apply',
    description:
      'Fills employer application wizards from your job tracker up to the submit button. You always press submit yourself.',
    permissions: ['storage'],
    // The API origin is user-configured; the options page requests host
    // access for it at runtime via optional_host_permissions.
    optional_host_permissions: ['http://*/*', 'https://*/*'],
    browser_specific_settings: {
      gecko: {
        id: 'almost-apply@localhost',
        strict_min_version: '121.0',
      },
    },
  },
});
