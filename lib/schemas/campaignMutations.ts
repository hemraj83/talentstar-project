import { z } from "zod"

export const campaignCreateSchema = z.object({
  brandName: z.string().min(1).max(128),
  title: z.string().min(1).max(256),
  description: z.string().max(2000).optional().default(""),
  category: z.string().min(1).max(64),
  budget: z.number().finite().nonnegative(),
  rewardPerCreator: z.number().finite().nonnegative(),
  totalSlots: z.number().int().min(1).max(100),
  requirements: z.array(z.string().max(512)).max(20).optional().default([]),
  deadline: z.string().max(64).optional(),
})

export const campaignApproveSchema = z.object({
  campaignId: z.string().min(1).max(128),
  creatorId: z.string().min(1).max(128),
})

export const campaignRejectSchema = campaignApproveSchema

export const campaignReviewSchema = z.object({
  submissionId: z.string().min(1).max(128),
  status: z.enum(["approved", "rejected"]),
  feedback: z.string().max(500).optional(),
  idempotencyKey: z.string().min(8).max(128),
})

export const campaignSubmitSchema = z.object({
  campaignId: z.string().min(1).max(128),
  videoId: z.string().min(1).max(128),
})
