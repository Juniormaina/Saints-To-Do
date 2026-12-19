import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiErrorBody } from '../lib/api-error';

const publicErrors: Record<number, { code: string; message: string }> = {
  400: { code: 'INVALID_INPUT', message: 'The request is invalid.' },
  401: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' },
  403: { code: 'FORBIDDEN', message: 'The request is not allowed.' },
  404: { code: 'NOT_FOUND', message: 'The requested resource was not found.' },
  409: {
    code: 'CONFLICT',
    message: 'The request conflicts with existing data.',
  },
  429: {
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please try again later.',
  },
};

/** Converts Nest and unexpected errors into the documented response shape. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : 500;

    if (
      exception instanceof HttpException &&
      isApiErrorBody(exception.getResponse())
    ) {
      response.status(status).json(exception.getResponse());
      return;
    }

    const error = publicErrors[status] ?? {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    };
    const responseStatus = status >= 400 && status < 600 ? status : 500;

    response.status(responseStatus).json({
      error: { ...error, fields: {} },
    } satisfies ApiErrorBody);
  }
}

function isApiErrorBody(value: string | object): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false;
  }

  const error = value.error;
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    'fields' in error
  );
}
