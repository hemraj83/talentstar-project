import type { Creator, TalentCategory } from "@/lib/types"

/**
 * Limitless Talent uses stricter comment checks (phrase + spam heuristics).
 * Plug in Perspective API / Hive / custom models for production scale.
 */

const HARMFUL_PHRASES = [
  "kill yourself",
  "kys",
  "go die",
  "die already",
  "hope you die",
  "neck yourself",
]

export function requiresLimitlessCommentModeration(
  videoCategory: TalentCategory,
  creator?: Creator | null,
): boolean {
  return videoCategory === "limitless" || Boolean(creator?.isLimitlessTalent)
}

export function isLikelyOffensive(message: string): boolean {
  const t = message.toLowerCase().replace(/\s+/g, " ").trim()
  if (t.length < 2) return false
  if (HARMFUL_PHRASES.some((p) => t.includes(p))) return true
  // Spam / rage spam (same char repeated)
  if (/(.)\1{14,}/.test(message)) return true
  return false
}

/** Spam pattern (any category) — feeds AI Trust spam strikes when abused. */
export function isLikelySpamPattern(message: string): boolean {
  if (/(.)\1{14,}/.test(message)) return true
  const t = message.trim()
  if (t.length > 80 && /^(.{1,5})\1{8,}$/.test(t.replace(/\s/g, ""))) return true
  return false
}

/** Returns true if the comment should be auto-hidden from public threads. */
export function shouldAutoHideComment(
  message: string,
  videoCategory: TalentCategory,
  creator?: Creator | null,
): boolean {
  if (!requiresLimitlessCommentModeration(videoCategory, creator)) return false
  return isLikelyOffensive(message)
}
