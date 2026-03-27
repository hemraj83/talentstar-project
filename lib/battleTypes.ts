/**
 * Competition Arena — battle system types (client-safe, no fs).
 */

import type { TalentCategory } from "@/lib/types"

export type BattleMode = "quick" | "pro" | "tournament"

export type BattleParticipantMode = "solo" | "team" | "ai"

export type BattleStatus =
  | "draft"
  | "matchmaking"
  | "invited"
  | "countdown"
  | "live"
  | "ended"
  | "cancelled"

export type BattleParticipant = {
  userId: string
  /** Display / creator profile when linked */
  creatorId?: string | null
  teamId?: string | null
  slot: "a" | "b"
  /** Coins sent as support (not entry) */
  coinsSupport: number
  giftsCount: number
  votes: number
  /** Paid votes (100 coins = 1 vote) */
  paidVoteCount: number
  /** 0–100 heuristic */
  aiPerformanceScore: number
  /** Battle boost multiplier (1 + paid boost tiers) */
  boostMultiplier: number
  /** Suspicion 0–1 from anti-cheat */
  suspicionScore: number
  hasJoined: boolean
  entryPaid: boolean
}

export type BattleScores = {
  sideA: number
  sideB: number
  /** Last computed breakdown */
  breakdown?: {
    a: { coins: number; gifts: number; votes: number; ai: number }
    b: { coins: number; gifts: number; votes: number; ai: number }
  }
}

export type BattlePsychologyFlags = {
  nearWinShown?: boolean
  urgencyFlashUntilISO?: string | null
}

export type BattleLbRow = {
  userId: string
  wins: number
  losses: number
  points: number
  championBadges: number
  aiWins: number
}

export type ArenaBattle = {
  battleId: string
  mode: BattleMode
  participantMode: BattleParticipantMode
  category: TalentCategory
  status: BattleStatus
  participants: BattleParticipant[]
  scores: BattleScores
  /** Quick: random seconds 60–180; Pro: max 15m in ms */
  durationMs: number
  /** Pro / tournament entry per participant */
  entryFeeCoins: number
  /** Sum of entry fees held in escrow (virtual; wallet on platform) */
  poolCoins: number
  isPublic: boolean
  inviteeUserId?: string | null
  /** Custom rules text */
  rulesText?: string
  /** Double-or-nothing links to previous battle */
  rematchOfBattleId?: string | null
  doubleOrNothingActive?: boolean
  /** VIP paid viewers (user ids) */
  vipViewerIds: string[]
  /** Boost purchases (userId -> coins spent on visibility) */
  boostSpendByUser: Record<string, number>
  /** Highlighted supporters */
  highlightedSupporterIds: string[]
  audienceCount: number
  createdAtISO: string
  countdownEndsAtISO?: string | null
  liveEndsAtISO?: string | null
  endedAtISO?: string | null
  winnerUserId?: string | null
  loserUserId?: string | null
  /** Tournament round label */
  tournamentRound?: "r32" | "r16" | "quarter" | "semi" | "final" | null
  psychology: BattlePsychologyFlags
  /** AI opponent label when participantMode === ai */
  aiLabel?: string | null
}
