import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { ApiException } from './api-error';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  it('rejects unknown fields with the documented error body', () => {
    const pipe = new ZodValidationPipe(z.object({ name: z.string() }).strict());

    try {
      pipe.transform({ name: 'List', extra: true });
      throw new Error('Expected validation to fail.');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiException);
      expect((error as ApiException).getStatus()).toBe(400);
      expect((error as ApiException).getResponse()).toEqual({
        error: {
          code: 'INVALID_INPUT',
          message: 'Request validation failed.',
          fields: { request: ['Unrecognized key: "extra"'] },
        },
      });
    }
  });
});
