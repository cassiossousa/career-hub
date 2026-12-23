import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// vite.config.ts runs before Vite loads .env files into import.meta.env, and
// only VITE_* vars are exposed there anyway - so API_PROXY_TARGET (a Node-side,
// non-VITE var) must be read from the env files explicitly. Empty prefix
// returns every parsed var; real shell env vars still take precedence.
export default defineConfig(({ mode }) => {
  const envDir = path.dirname(fileURLToPath(import.meta.url));
  const fileEnv = loadEnv(mode, envDir, '');
  const apiProxy = {
    '/api': {
      target:
        process.env.API_PROXY_TARGET ??
        fileEnv.API_PROXY_TARGET ??
        'http://127.0.0.1:8000',
      changeOrigin: true,
    },
  };

  return {
    plugins: [react()],
    resolve: {
      alias: {
        // See tldts-shim.mjs: drops the ~700 kB public-suffix trie from the
        // demo-mock bundle; CookieJar domain matching stays functional.
        tldts: path.resolve(envDir, 'tldts-shim.mjs'),
      },
      tsconfigPaths: true,
      // npm nests @mui/material per workspace (almost-apply uses React 19);
      // without dedupe the bundle ships two copies of MUI.
      dedupe: ['@mui/material'],
    },
    server: {
      port: 5174,
      strictPort: true,
      proxy: apiProxy,
    },
    preview: {
      port: 4174,
      strictPort: true,
      proxy: apiProxy,
    },
  };
});
