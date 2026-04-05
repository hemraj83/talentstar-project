import { z } from "zod"

export const adIdBodySchema = z.object({
  adId: z.string().min(1).max(128),
})
