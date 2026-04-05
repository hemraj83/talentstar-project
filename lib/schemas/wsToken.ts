import { z } from "zod"

export const wsTokenRequestSchema = z.object({
  purpose: z.enum(["battle", "live"]),
})
