import { z } from 'zod';

/** Schema for a list UUID path parameter. */
export const listIdSchema = z.string().uuid();

/** Request schema for creating or renaming a list. */
export const listNameSchema = z
  .object({ name: z.string().trim().min(1).max(100) })
  .strict();

export type ListNameInput = z.infer<typeof listNameSchema>;
