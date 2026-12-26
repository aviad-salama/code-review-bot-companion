import { setupServer } from 'msw/node';

/**
 * Shared MSW v2 server instance used across frontend tests.
 * Individual test suites register endpoint handlers via server.use(...).
 */
export const server = setupServer();
