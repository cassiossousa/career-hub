import { setupServer } from 'msw/node';
import { handlers } from './handlers';

/** @internal Node MSW server for Jest; the browser worker in browser.ts is the runtime path. */
export const server = setupServer(...handlers);
