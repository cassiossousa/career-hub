import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';
import { resetMockData } from '../mocks/mockState';
import { server } from '../mocks/server';
import { drainQueryClients } from './queryClientRegistry';

configure({ asyncUtilTimeout: 8000 });

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});
afterEach(async () => {
  server.resetHandlers();
  resetMockData();
  await drainQueryClients();
});
afterAll(() => {
  server.close();
});
