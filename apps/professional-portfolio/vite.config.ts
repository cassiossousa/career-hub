import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

// vite.config.ts runs before Vite loads .env files into import.meta.env, and
// only VITE_* vars are exposed there anyway — so API_PROXY_TARGET (a Node-side,
// non-VITE var) must be read from the env files explicitly. Empty prefix
// returns every parsed var; real shell env vars still take precedence.
export default defineConfig(({ mode }) => {
  const webRoot = path.dirname(fileURLToPath(import.meta.url));
  const fileEnv = loadEnv(mode, webRoot, '');
  const apiProxy = {
    '/api': {
      target:
        process.env.API_PROXY_TARGET ??
        fileEnv.API_PROXY_TARGET ??
        'http://localhost:8000',
      changeOrigin: true,
    },
  };

  return {
    root: webRoot,
    base: process.env.VITE_BASE_PATH ?? '/',
    plugins: [react(), tsconfigPaths()],
    resolve: {
      // npm nests @mui/material per workspace (almost-apply uses React 19);
      // without dedupe the portfolio bundle ships two copies of MUI.
      dedupe: ['@mui/material'],
    },
    server: { proxy: apiProxy },
    preview: { host: true, port: 4173, proxy: apiProxy },
  };
});
