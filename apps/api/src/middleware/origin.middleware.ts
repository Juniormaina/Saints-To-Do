import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { sendApiError } from '../lib/api-error';

const mutatingMethods = new Set(['POST', 'PATCH', 'DELETE']);

/** Enforces same-origin browser requests for API mutations and JSON request bodies. */
export function originMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (
    !request.path.toLowerCase().startsWith('/api/') ||
    !mutatingMethods.has(request.method)
  ) {
    next();
    return;
  }

  if (request.get('origin') !== env.WEB_ORIGIN) {
    sendApiError(
      response,
      403,
      'ORIGIN_REJECTED',
      'The request origin is not allowed.',
    );
    return;
  }

  const contentLength = Number(request.get('content-length') ?? 0);
  const hasBody =
    contentLength > 0 || Boolean(request.get('transfer-encoding'));
  if (hasBody && !request.is('application/json')) {
    sendApiError(
      response,
      400,
      'INVALID_INPUT',
      'Request bodies must use application/json.',
      {
        body: ['Expected application/json.'],
      },
    );
    return;
  }

  next();
}
