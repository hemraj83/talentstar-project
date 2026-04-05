import { z } from "zod"

const disclosureAccepted = z
  .union([z.boolean(), z.string()])
  .transform((v) => v === true || String(v).trim().toLowerCase() === "true")

/** Non-file fields from POST /api/ai/upload (multipart). Mirrors `uploadFormMeta` + AI disclosure. */
export const aiUploadFormMetaSchema = z
  .object({
    title: z.string().min(1).max(512),
    description: z.string().max(5000).optional().default(""),
    category: z.string().max(128).optional().default(""),
    secondaryTags: z.string().max(2000).optional().default(""),
    durationSeconds: z.string().max(32).optional().nullable(),
    aiDisclosureAccepted: disclosureAccepted,
  })
  .refine((d) => d.aiDisclosureAccepted === true, {
    message: "AI disclosure must be accepted",
    path: ["aiDisclosureAccepted"],
  })

export type AiUploadFormMeta = z.infer<typeof aiUploadFormMetaSchema>
