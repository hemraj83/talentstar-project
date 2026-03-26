/**
 * AI Trust Score — client-safe types (no Node/fs).
 */

/** Persisted moderation / verification signals per creator (0–100 score is computed). */
export type TrustSignals = {
  faceVerified: boolean
  /** Community / moderation reports (weighted down in score). */
  reportCount: number
  /** Duplicate-content flags (uploads or hashes). */
  duplicateFlagCount: number
  /** Spam / abuse strikes (comments, uploads, rate-limit abuse). */
  spamStrikeCount: number
}

export const TRUST_SIGNALS_DEFAULTS: TrustSignals = {
  faceVerified: false,
  reportCount: 0,
  duplicateFlagCount: 0,
  spamStrikeCount: 0,
}

export type TrustBreakdown = TrustSignals & {
  trustScore: number
  /** 0–1 from watch-time completion across this creator’s videos. */
  avgRetentionRatio: number
  /** 0–1 from likes/comments vs views. */
  engagementQuality: number
}
