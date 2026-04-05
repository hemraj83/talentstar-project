import { z } from "zod"

export const statusUploadFormSchema = z.object({
  caption: z.string().max(200),
  categoryTag: z.string().max(64).optional().default("daily"),
})
