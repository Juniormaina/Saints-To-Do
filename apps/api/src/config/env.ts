import { z } from 'zod';

const environmentSchema = z
  .object({
    API_PORT: z
      .string()
      .regex(/^\d+$/, 'API_PORT must be an integer')
      .default('3000')
      .transform(Number)
      .pipe(z.number().int().min(1).max(65_535)),
    PORT: z.coerce.number().int().min(1).max(65_535).optional(),
    WEB_ORIGIN: z.url().default('http://localhost:5173'),
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    TRUST_PROXY_HOPS: z
      .string()
      .regex(/^\d+$/, 'TRUST_PROXY_HOPS must be an integer')
      .default('0')
      .transform(Number)
      .pipe(z.number().int().min(0).max(10)),
    DATABASE_URL: z.url(),
    TEST_DATABASE_URL: z.url().optional(),
  })
  .superRefine((configuration, context) => {
    if (configuration.NODE_ENV !== 'test') {
      return;
    }

    if (!configuration.TEST_DATABASE_URL) {
      context.addIssue({
        code: 'custom',
        path: ['TEST_DATABASE_URL'],
        message: 'TEST_DATABASE_URL is required when NODE_ENV=test.',
      });
      return;
    }

    const productionDatabase = new URL(configuration.DATABASE_URL);
    const testDatabase = new URL(configuration.TEST_DATABASE_URL);
    if (
      `${productionDatabase.host}${productionDatabase.pathname}` ===
      `${testDatabase.host}${testDatabase.pathname}`
    ) {
      context.addIssue({
        code: 'custom',
        path: ['TEST_DATABASE_URL'],
        message: 'The test database must be separate from DATABASE_URL.',
      });
    }
    if (!decodeURIComponent(testDatabase.pathname).endsWith('_test')) {
      context.addIssue({
        code: 'custom',
        path: ['TEST_DATABASE_URL'],
        message: 'The test database name must end with _test.',
      });
    }
  });

// Render sets RENDER_EXTERNAL_URL to the service's public URL.
const result = environmentSchema.safeParse({
  ...process.env,
  WEB_ORIGIN: process.env.WEB_ORIGIN || process.env.RENDER_EXTERNAL_URL,
});

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

/** Validated runtime configuration shared by the API. */
export const env = result.data;
