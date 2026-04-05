import { z } from "zod"

/** POST /api/admin/currency */
export const adminCurrencyPostBodySchema = z.object({
  coinValueUsd: z.number().optional(),
  coinValueInr: z.number().optional(),
  rates: z.record(z.string(), z.number()).optional(),
})

/** PUT /api/admin/help */
export const adminHelpPutBodySchema = z.object({
  helpVersion: z.number(),
  sections: z.record(z.string(), z.unknown()),
})

/** POST /api/admin/payout/approve */
export const adminPayoutApprovePostBodySchema = z.object({
  payoutId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/admin/payout/paid */
export const adminPayoutPaidPostBodySchema = adminPayoutApprovePostBodySchema

/** POST /api/ads/reward */
export const adsRewardPostBodySchema = z.object({
  adId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
  idempotencyKey: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/ai/studio/job */
export const aiStudioJobPostBodySchema = z
  .object({
    type: z.string().optional(),
    creatorId: z.string().optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .partial()
  .default({})

/** POST /api/battles/pro */
export const battlesProPostBodySchema = z
  .object({
    opponentUserId: z.string().optional(),
    creatorId: z.string().optional(),
    opponentCreatorId: z.string().optional(),
    category: z.string().optional(),
    isPublic: z.boolean().optional(),
    rulesText: z.string().optional(),
  })
  .partial()
  .default({})

/** POST /api/battles/quick-match */
export const battlesQuickMatchPostBodySchema = z
  .object({
    category: z.string().optional(),
  })
  .partial()
  .default({})

/** POST /api/battles/tournament-duel */
export const battlesTournamentDuelPostBodySchema = z
  .object({
    opponentUserId: z.string().optional(),
    creatorId: z.string().optional(),
    opponentCreatorId: z.string().optional(),
    category: z.string().optional(),
  })
  .partial()
  .default({})

/** POST /api/battles/[id]/boost */
export const battleBoostPostBodySchema = z
  .object({
    side: z.string().optional(),
  })
  .partial()
  .default({})

/** POST /api/battles/[id]/entry — body ignored; accept any JSON object */
export const battleEntryPostBodySchema = z.unknown().transform((v) => {
  if (typeof v === "object" && v !== null && !Array.isArray(v)) {
    return v as Record<string, unknown>
  }
  return {}
})

/** POST /api/battles/[id]/gift */
export const battleGiftPostBodySchema = battleBoostPostBodySchema

/** POST /api/battles/[id]/rematch-double */
export const battleRematchDoublePostBodySchema = battleEntryPostBodySchema

/** POST /api/battles/[id]/support */
export const battleSupportPostBodySchema = z
  .object({
    side: z.string().optional(),
    coins: z.union([z.number(), z.string(), z.null(), z.undefined()]).optional(),
  })
  .partial()
  .default({})

/** POST /api/battles/[id]/vip */
export const battleVipPostBodySchema = battleEntryPostBodySchema

/** POST /api/battles/[id]/vote */
export const battleVotePostBodySchema = z
  .object({
    side: z.string().optional(),
    packs: z.union([z.number(), z.string(), z.null(), z.undefined()]).optional(),
  })
  .partial()
  .default({})

/** POST /api/campaign/apply */
export const campaignApplyPostBodySchema = z.object({
  campaignId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
  message: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/coin/transfer */
export const coinTransferPostBodySchema = z.object({
  toUserId: z.string().optional(),
  videoId: z.string().optional(),
  type: z.string().optional(),
  amount: z.union([z.number(), z.string(), z.null(), z.undefined()]).optional(),
  idempotencyKey: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST body schema (legacy `/api/comment/like` — deprecated; active: `/api/comments/like`). */
export const commentLikePostBodySchema = z.object({
  commentId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? undefined : String(v).trim())),
})

/** POST body schema (legacy `/api/comment/pin` — deprecated; active: `/api/comments/pin`). */
export const commentPinPostBodySchema = z.object({
  videoId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? undefined : String(v).trim())),
  commentId: z.union([z.string(), z.number(), z.null(), z.undefined()]).optional(),
})

/** POST body schema (legacy `/api/comment` — deprecated; active: `/api/comments`). */
export const commentPostBodySchema = z.object({
  videoId: z.string().optional(),
  message: z.string().optional(),
  parentId: z.union([z.string(), z.null()]).optional(),
  authorHandle: z.string().optional(),
  authorName: z.string().optional(),
  idempotencyKey: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/content/unlock */
export const contentUnlockPostBodySchema = z.object({
  videoId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim().slice(0, 128))),
  idempotencyKey: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/content-intent */
export const contentIntentPostBodySchema = z
  .object({
    origin: z.enum(["real", "ai"]).optional(),
  })
  .partial()
  .default({})

/** POST /api/creator/goal */
export const creatorGoalPostBodySchema = z.object({
  creatorId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
  goalAmount: z.union([z.number(), z.string(), z.null(), z.undefined()]).optional(),
  goalTitle: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/creator/settings */
export const creatorSettingsPostBodySchema = z.object({
  creatorId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim().slice(0, 128)))
    .optional(),
  defaultUnlockPrice: z.number().optional(),
  defaultIsLocked: z.boolean().optional(),
  commentUnlockEnabled: z.boolean().optional(),
  tipEnabled: z.boolean().optional(),
  minTipAmount: z.number().optional(),
  previewDuration: z.number().optional(),
  isInspiring: z.boolean().optional(),
  isSpecialCategory: z.boolean().optional(),
  isLimitlessTalent: z.boolean().optional(),
  talentType: z.union([z.string(), z.null()]).optional(),
  story: z.union([z.string(), z.null()]).optional(),
})

/** POST /api/dm/request */
export const dmRequestPostBodySchema = z.object({
  fromUserId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim()).slice(0, 128)),
  toUserId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim()).slice(0, 128)),
})

/** POST /api/dm/unlock */
export const dmUnlockPostBodySchema = z.object({
  toUserId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim()).slice(0, 128)),
  idempotencyKey: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/feed/behavior */
export const feedBehaviorPostBodySchema = z.object({
  scrollDepth: z.number().optional(),
})

/** POST /api/feed/not-interested */
export const feedNotInterestedPostBodySchema = z.object({
  videoId: z.string().optional(),
})

/** POST /api/follow */
export const followPostBodySchema = z.object({
  creatorId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim().slice(0, 64))),
  action: z.string().optional(),
})

/** POST /api/guardian/link */
export const guardianLinkPostBodySchema = z.object({
  parentId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim()).slice(0, 128)),
  childId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim()).slice(0, 128)),
})

/** POST /api/guardian/policy */
export const guardianPolicyPostBodySchema = z.object({
  childId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim().slice(0, 128))),
  earningsLocked: z.boolean().optional(),
  chatSafetyMode: z.string().optional(),
})

/** POST /api/like */
export const likePostBodySchema = z.object({
  videoId: z.string().optional(),
  action: z.string().optional(),
})

/** POST /api/live/chat */
export const liveChatPostBodySchema = z
  .object({
    liveId: z.unknown().optional(),
    message: z.unknown().optional(),
  })
  .partial()
  .default({})

/** POST /api/live/gift */
export const liveGiftPostBodySchema = z
  .object({
    creatorId: z.string().optional(),
    giftId: z.string().optional(),
    liveId: z.unknown().optional(),
    idempotencyKey: z
      .union([z.string(), z.number(), z.null(), z.undefined()])
      .transform((v) => (v == null ? "" : String(v).trim())),
  })
  .partial()
  .default({})

/** POST /api/live/join */
export const liveJoinPostBodySchema = z
  .object({
    liveId: z.unknown().optional(),
  })
  .partial()
  .default({})

/** POST /api/live/leave */
export const liveLeavePostBodySchema = liveJoinPostBodySchema

/** POST /api/live/moderate */
export const liveModeratePostBodySchema = z
  .object({
    liveId: z.unknown().optional(),
    action: z.unknown().optional(),
    messageId: z.unknown().optional(),
  })
  .partial()
  .default({})

/** PATCH /api/live/[id]/sports */
export const liveSportsPatchBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("setTeams"),
    homeTeamName: z.unknown().optional(),
    awayTeamName: z.unknown().optional(),
  }),
  z.object({
    action: z.literal("setScores"),
    homeScore: z.unknown().optional(),
    awayScore: z.unknown().optional(),
  }),
  z.object({
    action: z.literal("incHome"),
    delta: z.unknown().optional(),
  }),
  z.object({
    action: z.literal("incAway"),
    delta: z.unknown().optional(),
  }),
  z.object({ action: z.literal("timerStart") }),
  z.object({ action: z.literal("timerPause") }),
  z.object({ action: z.literal("timerReset") }),
])

/** POST /api/live/[id]/team-tip */
export const liveTeamTipPostBodySchema = z
  .object({
    side: z.string().optional(),
    amount: z.union([z.number(), z.string(), z.null(), z.undefined()]).optional(),
  })
  .partial()
  .default({})

/** POST /api/payments/razorpay/order */
export const razorpayOrderPostBodySchema = z.object({
  packageId: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/payments/razorpay/verify */
export const razorpayVerifyPostBodySchema = z.object({
  razorpay_order_id: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
  razorpay_payment_id: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
  razorpay_signature: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/payout/request */
export const payoutRequestPostBodySchema = z.object({
  amount: z.unknown().optional(),
  otp: z.unknown().optional(),
  idempotencyKey: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/referral/register */
export const referralRegisterPostBodySchema = z.object({
  referredBy: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim()).slice(0, 128)),
})

/** POST /api/share */
export const sharePostBodySchema = z.object({
  videoId: z.string().optional(),
})

/** POST /api/status/view */
export const statusViewPostBodySchema = z.object({
  statusId: z.string().optional(),
})

/** POST /api/teams */
export const teamsPostBodySchema = z.object({
  name: z.string().optional(),
  bio: z.string().optional(),
  slug: z.string().optional(),
  avatarUrl: z.string().optional(),
})

/** POST /api/teams/[slug]/follow */
export const teamSlugFollowPostBodySchema = z.object({
  action: z.string().optional(),
})

/** POST /api/teams/[slug]/members */
export const teamSlugMembersPostBodySchema = z.object({
  userId: z.string().optional(),
  role: z.string().optional(),
  creatorId: z.union([z.string(), z.null()]).optional(),
})

/** PATCH /api/teams/[slug]/members */
export const teamSlugMembersPatchBodySchema = z.object({
  targetUserId: z.string().optional(),
  role: z.string().optional(),
})

/** PATCH /api/teams/[slug] */
export const teamSlugPatchBodySchema = z.object({
  name: z.string().optional(),
  bio: z.string().optional(),
  avatarUrl: z.string().optional(),
})

/** POST /api/tournaments */
export const tournamentsPostBodySchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    teamIds: z.array(z.unknown()).optional(),
  })
  .partial()
  .default({})

/** POST /api/tournaments/[id]/advance */
export const tournamentAdvancePostBodySchema = z
  .object({
    matchId: z.string().optional(),
    winnerTeamId: z.string().optional(),
  })
  .partial()
  .default({})

/** POST /api/user/currency */
export const userCurrencyPostBodySchema = z.object({
  userCurrency: z.string().optional(),
  countryCode: z.string().optional(),
})

/** POST /api/user/locale */
export const userLocalePostBodySchema = z.object({
  locale: z.string().optional(),
})

/** POST /api/view */
export const viewPostBodySchema = z.object({
  videoId: z.string().optional(),
})

/** POST /api/wallet/otp/verify */
export const walletOtpVerifyPostBodySchema = z.object({
  otp: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => (v == null ? "" : String(v).trim())),
})

/** POST /api/watch-session */
export const watchSessionPostBodySchema = z.object({
  videoId: z.string().optional(),
  duration: z.number().optional(),
  watchTimeSeconds: z.number().optional(),
  category: z.string().optional(),
})

/** POST /api/watch-time */
export const watchTimePostBodySchema = z.object({
  videoId: z.string().optional(),
  seconds: z.number().optional(),
  category: z.string().optional(),
})
