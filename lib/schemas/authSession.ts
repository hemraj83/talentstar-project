import { z } from "zod"
import { MIN_TIP_COINS } from "@/lib/tipGifts"

/** Optional JSON body for session bootstrap; identity is always server-issued (never client `userId`). */
export const sessionBootstrapSchema = z
  .object({
    /** Not used for auth; reserved for analytics (never trusted as identity). */
    clientInstanceKey: z.string().min(1).max(256).optional(),
  })
  .strict()

export const coinPurchaseSchema = z.object({
  packageId: z.string().min(1).max(64),
  idempotencyKey: z.string().min(8).max(128),
})

export const coinTipSchema = z.object({
  toUserId: z.string().min(1).max(128),
  videoId: z.string().max(128).nullable().optional(),
  amount: z.number().int().min(MIN_TIP_COINS).max(1_000_000_000),
  idempotencyKey: z.string().min(8).max(128),
  /** Client-only: drives gift animation; optional */
  giftId: z.string().max(32).optional(),
})

export const upgradePlanSchema = z.object({
  plan: z.enum(["pro", "elite"]),
  idempotencyKey: z.string().min(8).max(128),
})
