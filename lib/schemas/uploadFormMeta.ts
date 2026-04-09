import { z } from "zod"

/** Non-file fields from POST /api/upload (multipart). */
export const uploadFormMetaSchema = z.object({
  title: z.string().min(1).max(512),
  description: z.string().max(5000).optional().default(""),
  category: z.string().max(128).optional().default(""),
  secondaryTags: z.string().max(2000).optional().default(""),
  durationSeconds: z.string().max(32).optional().nullable(),
  contentType: z.enum(["solo", "group"]),
})

export type UploadFormMeta = z.infer<typeof uploadFormMetaSchema>
