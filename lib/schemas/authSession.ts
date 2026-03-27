import { z } from "zod"

/** Anonymous device id generated client-side; bound to httpOnly session once. */
export const sessionBootstrapSchema = z.object({
  userId: z
    .string()
    .min(3)
    .max(128)
    .regex(/^u_[a-zA-Z0-9_]+$/, "Invalid user id format"),
})

export const coinPurchaseSchema = z.object({
  packageId: z.string().min(1).max(64),
  idempotencyKey: z.string().min(8).max(128),
})

export const coinTipSchema = z.object({
  toUserId: z.string().min(1).max(128),
  videoId: z.string().max(128).nullable().optional(),
  amount: z.number().int().positive().max(1_000_000_000),
  idempotencyKey: z.string().min(8).max(128),
  /** Client-only: drives gift animation; optional */
  giftId: z.string().max(32).optional(),
})

export const upgradePlanSchema = z.object({
  plan: z.enum(["pro", "elite"]),
  idempotencyKey: z.string().min(8).max(128),
})
