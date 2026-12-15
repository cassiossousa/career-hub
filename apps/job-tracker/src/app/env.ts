export type DataMode = 'demo' | 'live';

const isDev = import.meta.env.DEV;
const apiUrl = import.meta.env.VITE_API_URL ?? '';
const apiKey = import.meta.env.VITE_API_KEY ?? '';

const liveConfigured =
  import.meta.env.VITE_DATA_MODE === 'live' && apiUrl !== '' && apiKey !== '';

export const env = {
  apiUrl,
  apiKey,
  isDev,
  dataMode: isDev
    ? import.meta.env.VITE_MOCK_API === 'false'
      ? 'live'
      : 'demo'
    : liveConfigured
      ? 'live'
      : 'demo',
} as const;
