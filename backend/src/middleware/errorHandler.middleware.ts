import type { NextFunction, Request, Response } from 'express';
import { ServiceError } from '../errors/index.js';

export interface FormattedErrorResponse {
  statusCode: number;
  message: string;
}

/** Maps application, syntax, and Gemini API errors to clean HTTP status codes and messages. */
export function classifyError(error: unknown): FormattedErrorResponse {
  if (error instanceof ServiceError) {
    return {
      statusCode: error.statusCode,
      message: error.message,
    };
  }

  if (error instanceof SyntaxError && 'body' in error) {
    return {
      statusCode: 400,
      message: 'Malformed JSON in request body.',
    };
  }

  if (error instanceof Error) {
    const rawMessage = error.message;
    if (rawMessage.includes('timed out')) {
      return {
        statusCode: 504,
        message: 'Gemini took too long to respond due to high demand. Please try again in a moment.',
      };
    }

    if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
      return {
        statusCode: 429,
        message: 'Gemini API rate limit reached. Please wait 30–60 seconds and try again.',
      };
    }

    if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
      return {
        statusCode: 503,
        message: 'Gemini servers are currently busy. Please try again in a few seconds.',
      };
    }

    return {
      statusCode: 500,
      message: rawMessage,
    };
  }

  return {
    statusCode: 500,
    message: 'Request failed unexpectedly.',
  };
}

/** Returns a structured 404 JSON response for unmatched API routes. */
export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'API endpoint not found.' });
}

/**
 * Global Express error-handling middleware ensuring every failure returns
 * consistent JSON without leaking HTML error pages or stack traces.
 */
export function globalErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const { statusCode, message } = classifyError(err);
  if (statusCode >= 500 && statusCode !== 503 && statusCode !== 504) {
    console.error('Unhandled API error:', err);
  }

  res.status(statusCode).json({ error: message });
}