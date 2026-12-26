import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './mswServer';

// Start MSW interception before all frontend tests so no real HTTP calls escape.
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

// Reset per-test MSW overrides and unmount React trees to guarantee test isolation.
afterEach(() => {
  server.resetHandlers();
  cleanup();
});

afterAll(() => {
  server.close();
});
