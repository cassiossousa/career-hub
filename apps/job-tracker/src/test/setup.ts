import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';
import { resetMockData } from '../mocks/mockState';
import { server } from '../mocks/server';

configure({ asyncUtilTimeout: 8000 });

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});
afterEach(() => {
  server.resetHandlers();
  resetMockData();
});
afterAll(() => {
  server.close();
});
