import { HttpException } from '@nestjs/common';
import type { Response } from 'express';

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    fields: Record<string, string[]>;
  };
};

/** A controlled HTTP error whose public response follows the API error contract. */
export class ApiException extends HttpException {
  constructor(
    status: number,
    code: string,
    message: string,
    fields: Record<string, string[]> = {},
  ) {
    super({ error: { code, message, fields } } satisfies ApiErrorBody, status);
  }
}

/** Sends a consistent public API error response. */
export function sendApiError(
  response: Response,
  status: number,
  code: string,
  message: string,
  fields: Record<string, string[]> = {},
): void {
  response
    .status(status)
    .json({ error: { code, message, fields } } satisfies ApiErrorBody);
}
