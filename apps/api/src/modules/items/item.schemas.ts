import { z } from 'zod';

/** Schema for a list or item UUID path parameter. */
export const itemResourceIdSchema = z.string().uuid();

/** Request schema for creating an item; rejects unknown keys. */
export const createItemSchema = z
  .object({
    text: z.string().trim().min(1).max(500),
  })
  .strict();

/** Request schema for changing item text and/or completion state. */
export const updateItemSchema = z
  .object({
    text: z.string().trim().min(1).max(500).optional(),
    isDone: z.boolean().optional(),
  })
  .strict()
  .refine(
    (changes) => changes.text !== undefined || changes.isDone !== undefined,
    {
      message: 'At least one item field must be provided.',
    },
  );

export type CreateItemInput = z.infer<typeof createItemSchema>;
export type UpdateItemInput = z.infer<typeof updateItemSchema>;
