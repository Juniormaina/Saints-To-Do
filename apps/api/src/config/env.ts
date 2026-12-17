import { z } from 'zod';

const environmentSchema = z.object({
  API_PORT: z
    .string()
    .regex(/^\d+$/, 'API_PORT must be an integer')
    .default('3000')
    .transform(Number)
    .pipe(z.number().int().min(1).max(65_535)),
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  DATABASE_URL: z.url().optional(),
});

const result = environmentSchema.safeParse(process.env);

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

/** Validated runtime configuration shared by the API. */
export const env = result.data;
