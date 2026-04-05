import { z } from "zod"

const sportsSchema = z
  .object({
    homeTeamName: z.string().min(1).max(128),
    awayTeamName: z.string().min(1).max(128),
    homeTeamId: z.string().max(128).nullable().optional(),
    awayTeamId: z.string().max(128).nullable().optional(),
  })
  .strict()

export const liveStartSchema = z.object({
  creatorId: z.string().min(1).max(128),
  title: z.string().min(1).max(200),
  category: z.string().min(1).max(64),
  moderatorUserIds: z.array(z.string().min(1).max(128)).max(20).optional(),
  sports: sportsSchema.nullable().optional(),
})

export const liveEndSchema = z.object({
  liveId: z.string().min(4).max(200),
})
