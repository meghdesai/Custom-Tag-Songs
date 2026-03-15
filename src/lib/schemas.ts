import { z } from "zod";

export const parsedQuerySchema = z.object({
  hard_filters: z
    .object({
      artist: z.string().min(1).optional(),
      language: z.string().min(1).optional(),
      year_start: z.number().int().optional(),
      year_end: z.number().int().optional(),
    })
    .default({}),
  soft_tags: z.array(z.string().min(1)).default([]),
  exclude_tags: z.array(z.string().min(1)).default([]),
  max_results: z.number().int().min(1).max(100).default(25),
  playlist_name: z.string().min(1).max(120),
});

export type ParsedQuery = z.infer<typeof parsedQuerySchema>;

export const parsePromptInputSchema = z.object({
  prompt: z.string().min(2).max(500),
});

export const userMemorySchema = z.object({
  content: z.string().max(4000),
});

export const tagCreateSchema = z.object({
  name: z.string().min(1).max(40),
  color: z.string().regex(/^#([A-Fa-f0-9]{6})$/).optional().nullable(),
});

export const tagUpdateSchema = z.object({
  name: z.string().min(1).max(40).optional(),
  color: z.string().regex(/^#([A-Fa-f0-9]{6})$/).optional().nullable(),
});

export const bulkTagSchema = z.object({
  trackIds: z.array(z.string().min(1)).min(1),
  tagNames: z.array(z.string().min(1)).min(1).max(20),
  action: z.enum(["add", "remove"]).default("add"),
});

export const trackPatchSchema = z.object({
  language: z.string().max(64).nullable().optional(),
  note: z.string().max(2000).nullable().optional(),
  tagIds: z.array(z.string().min(1)).optional(),
});

export const previewRequestSchema = z.object({
  prompt: z.string().min(2).max(500),
  parsedQuery: parsedQuerySchema.optional(),
});

export const createPlaylistSchema = z.object({
  name: z.string().min(1).max(120),
  prompt: z.string().min(2).max(500),
  parsedQuery: parsedQuerySchema,
  trackIds: z.array(z.string().min(1)).min(1).max(100),
});
