import { z } from "zod"

export const firebaseIdTokenBodySchema = z
  .object({
    idToken: z.string().min(200).max(24_576),
  })
  .strict()
