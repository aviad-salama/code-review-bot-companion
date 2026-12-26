import type { NextFunction, Request, Response } from 'express';
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { ServiceError } from '../../../src/errors/index.js';
import {
  classifyError,
  globalErrorHandler,
  notFoundHandler,
} from '../../../src/middleware/errorHandler.middleware.js';

function createMockResponse(headersSent = false) {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const res = {
    headersSent,
    status,
    json,
  } as unknown as Response;

  return { res, status, json };
}

describe('errorHandler.middleware', () => {
  describe('classifyError', () => {
    it('preserves explicit statusCode and message from ServiceError', () => {
      const result = classifyError(new ServiceError(404, 'Review session not found.'));

      expect(result).toEqual({
        statusCode: 404,
        message: 'Review session not found.',
      });
    });

    it('maps Express body-parser SyntaxError to 400 Malformed JSON', () => {
      const syntaxError = Object.assign(new SyntaxError('Unexpected token'), { body: '{' });

      expect(classifyError(syntaxError)).toEqual({
        statusCode: 400,
        message: 'Malformed JSON in request body.',
      });
    });

    it('maps Gemini timeout, 429 rate-limit, and 503 overload errors to user-friendly statuses', () => {
      expect(classifyError(new Error('Model timed out after 60s.')).statusCode).toBe(504);
      expect(classifyError(new Error('429 RESOURCE_EXHAUSTED')).statusCode).toBe(429);
      expect(classifyError(new Error('503 UNAVAILABLE')).statusCode).toBe(503);
    });

    it('falls back to 500 for generic Error instances and unknown non-Error throws', () => {
      expect(classifyError(new Error('Unexpected database failure'))).toEqual({
        statusCode: 500,
        message: 'Unexpected database failure',
      });
      expect(classifyError('raw string error')).toEqual({
        statusCode: 500,
        message: 'Request failed unexpectedly.',
      });
    });
  });

  describe('notFoundHandler', () => {
    it('responds with 404 and structured JSON error payload', () => {
      const { res, status, json } = createMockResponse();
      notFoundHandler({} as Request, res);

      expect(status).toHaveBeenCalledWith(404);
      expect(json).toHaveBeenCalledWith({ error: 'API endpoint not found.' });
    });
  });

  describe('globalErrorHandler', () => {
    it('delegates to next when headers have already been sent', () => {
      const { res, status } = createMockResponse(true);
      const next = vi.fn() as unknown as NextFunction;
      const err = new Error('Late stream error');

      globalErrorHandler(err, {} as Request, res, next);

      expect(next).toHaveBeenCalledWith(err);
      expect(status).not.toHaveBeenCalled();
    });

    it('logs unexpected 500 errors and sends a clean JSON error response', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { res, status, json } = createMockResponse(false);
      const next = vi.fn() as unknown as NextFunction;

      globalErrorHandler(new Error('Internal crash'), {} as Request, res, next);

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(status).toHaveBeenCalledWith(500);
      expect(json).toHaveBeenCalledWith({ error: 'Internal crash' });
      expect(next).not.toHaveBeenCalled();
    });
  });
});
