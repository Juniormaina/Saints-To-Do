import type { ErrorRequestHandler } from 'express';
import { sendApiError } from '../lib/api-error';

/** Converts JSON parser errors into the API's public error format. */
export const bodyParserErrorMiddleware: ErrorRequestHandler = (
  error: unknown,
  _request,
  response,
  _next,
) => {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number(error.status)
      : 500;

  if (status === 400) {
    sendApiError(
      response,
      400,
      'INVALID_INPUT',
      'Request body must contain valid JSON.',
      {
        body: ['Malformed JSON.'],
      },
    );
    return;
  }

  if (status === 413) {
    sendApiError(
      response,
      400,
      'INVALID_INPUT',
      'Request body exceeds the 10 KB limit.',
      {
        body: ['Body is too large.'],
      },
    );
    return;
  }

  sendApiError(
    response,
    500,
    'INTERNAL_ERROR',
    'An unexpected error occurred.',
  );
};
