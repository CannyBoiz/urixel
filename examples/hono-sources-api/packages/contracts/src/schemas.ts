import { z } from "zod";

export const createSourceRequestSchema = z.strictObject({
  // Long URLs can overflow PostgreSQL's unique index, and text columns can't store NUL.
  url: z
    .url({ protocol: /^https?$/ })
    .max(2048)
    .refine((url) => !url.includes("\0"), "Must not contain NUL characters"),
  publishedAt: z.iso.datetime({ offset: true }).nullable(),
});
export type CreateSourceRequest = z.infer<typeof createSourceRequestSchema>;

export const sourceResponseSchema = z.strictObject({
  id: z.number().int().positive(),
  url: z.string(),
  publishedAt: z.iso.datetime({ offset: true }).nullable(),
});
export type SourceResponse = z.infer<typeof sourceResponseSchema>;

export const sourceListResponseSchema = z.strictObject({
  items: z.array(sourceResponseSchema),
});
export type SourceListResponse = z.infer<typeof sourceListResponseSchema>;

export const lessonStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export type LessonStatus = z.infer<typeof lessonStatusSchema>;

export const lessonIdParamSchema = z.strictObject({
  // The largest PostgreSQL integer.
  id: z.coerce.number().int().positive().max(2_147_483_647),
});
