import { Injectable, PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { ApiException } from './api-error';

/** Validates a controller argument with a strict Zod schema. */
@Injectable()
export class ZodValidationPipe implements PipeTransform<unknown> {
  constructor(private readonly schema: z.ZodType) {}

  transform(value: unknown): unknown {
    const result = this.schema.safeParse(value);
    if (result.success) {
      return result.data;
    }

    const fields: Record<string, string[]> = {};
    for (const issue of result.error.issues) {
      const field = issue.path.length > 0 ? issue.path.join('.') : 'request';
      (fields[field] ??= []).push(issue.message);
    }

    throw new ApiException(
      400,
      'INVALID_INPUT',
      'Request validation failed.',
      fields,
    );
  }
}
