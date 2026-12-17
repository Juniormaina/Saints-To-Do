import { z } from 'zod';

const passwordSchema = z.string().refine((password) => {
  const length = Array.from(password).length;
  return length >= 12 && length <= 128;
}, 'Password must be between 12 and 128 characters.');

/** Request body schema for account registration; unknown keys are rejected. */
export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: passwordSchema,
  })
  .strict();

/** Request body schema for login; unknown keys are rejected. */
export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: passwordSchema,
  })
  .strict();

export type AuthCredentials = z.infer<typeof registerSchema>;
