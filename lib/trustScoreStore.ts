/**
 * Persisted trust signals + upload-day counters (server-only).
 */

import path from "path"
import type { TalentVideo } from "@/lib/types"
import {
  aggregateCreatorVideoMetrics,
  computeTrustScore,
  isMonetizationUnlocked,
  maxDailyUploadsForTrust,
  trustFeedMultiplier,
} from "@/lib/trustScore"
import type { TrustBreakdown, TrustSignals } from "@/lib/trustScoreTypes"
import { TRUST_SIGNALS_DEFAULTS } from "@/lib/trustScoreTypes"
import { safeRead, safeWrite } from "@/lib/safeJson"

const TRUST_JSON = path.join(process.cwd(), "data", "trust-scores.json")

type CreatorTrustRow = {
  faceVerified?: boolean
  reportCount?: number
  duplicateFlagCount?: number
  spamStrikeCount?: number
  /** ISO date (UTC) -> uploads that calendar day */
  uploadsByDay?: Record<string, number>
}

type TrustStoreFile = {
  version: 1
  creators: Record<string, CreatorTrustRow>
}

const EMPTY_STORE: TrustStoreFile = { version: 1, creators: {} }

async function load(): Promise<TrustStoreFile> {
  const parsed = await safeRead<TrustStoreFile>(TRUST_JSON, EMPTY_STORE)
  return parsed?.version === 1 && typeof parsed.creators === "object" ? parsed : EMPTY_STORE
}

async function save(store: TrustStoreFile): Promise<void> {
  await safeWrite(TRUST_JSON, store)
}

function rowToSignals(row: CreatorTrustRow | undefined): TrustSignals {
  if (!row) return { ...TRUST_SIGNALS_DEFAULTS }
  return {
    faceVerified: Boolean(row.faceVerified),
    reportCount: Math.max(0, row.reportCount ?? 0),
    duplicateFlagCount: Math.max(0, row.duplicateFlagCount ?? 0),
    spamStrikeCount: Math.max(0, row.spamStrikeCount ?? 0),
  }
}

export async function getTrustBreakdown(
  creatorId: string,
  allVideos: TalentVideo[],
): Promise<TrustBreakdown> {
  const store = await load()
  const row = store.creators[creatorId]
  const signals = rowToSignals(row)
  const { avgRetentionRatio, engagementQuality } = aggregateCreatorVideoMetrics(allVideos, creatorId)
  const trustScore = computeTrustScore(signals, avgRetentionRatio, engagementQuality)
  return {
    ...signals,
    trustScore,
    avgRetentionRatio,
    engagementQuality,
  }
}

/** Per-creator multiplier for feed ranking (same videos, trust-weighted). */
export async function getTrustMultiplierMapForVideos(
  videos: TalentVideo[],
): Promise<Map<string, number>> {
  const ids = new Set(videos.map((v) => v.creatorId))
  const map = new Map<string, number>()
  for (const id of ids) {
    const { trustScore } = await getTrustBreakdown(id, videos)
    map.set(id, trustFeedMultiplier(trustScore))
  }
  return map
}

export async function canCreatorMonetize(creatorId: string, allVideos: TalentVideo[]): Promise<boolean> {
  const { trustScore } = await getTrustBreakdown(creatorId, allVideos)
  return isMonetizationUnlocked(trustScore)
}

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10)
}

export type UploadSlotResult =
  | { allowed: true; remaining: number; max: number; trustScore: number }
  | {
      allowed: false
      reason: "trust_upload_cap"
      remaining: number
      max: number
      trustScore: number
    }

/** Check daily cap without mutating (call before save). */
export async function canCreatorUploadToday(
  creatorId: string,
  allVideos: TalentVideo[],
): Promise<UploadSlotResult> {
  const { trustScore } = await getTrustBreakdown(creatorId, allVideos)
  const max = maxDailyUploadsForTrust(trustScore)
  const store = await load()
  const row = store.creators[creatorId] ?? {}
  const day = todayUTC()
  const used = row.uploadsByDay?.[day] ?? 0
  if (used >= max) {
    return {
      allowed: false,
      reason: "trust_upload_cap",
      remaining: 0,
      max,
      trustScore,
    }
  }
  return {
    allowed: true,
    remaining: max - used - 1,
    max,
    trustScore,
  }
}

/** After a successful upload persist, increment this creator’s daily count. */
export async function recordSuccessfulUpload(creatorId: string): Promise<void> {
  const store = await load()
  const row = store.creators[creatorId] ?? {}
  const day = todayUTC()
  const byDay = { ...(row.uploadsByDay ?? {}) }
  byDay[day] = (byDay[day] ?? 0) + 1
  store.creators[creatorId] = { ...row, uploadsByDay: byDay }
  await save(store)
}

export async function recordSpamStrike(userId: string, delta = 1): Promise<void> {
  const store = await load()
  const row = store.creators[userId] ?? {}
  store.creators[userId] = {
    ...row,
    spamStrikeCount: Math.max(0, (row.spamStrikeCount ?? 0) + delta),
  }
  await save(store)
}

export async function recordReportAgainstCreator(creatorId: string, delta = 1): Promise<void> {
  const store = await load()
  const row = store.creators[creatorId] ?? {}
  store.creators[creatorId] = {
    ...row,
    reportCount: Math.max(0, (row.reportCount ?? 0) + delta),
  }
  await save(store)
}

export async function recordDuplicateFlag(creatorId: string, delta = 1): Promise<void> {
  const store = await load()
  const row = store.creators[creatorId] ?? {}
  store.creators[creatorId] = {
    ...row,
    duplicateFlagCount: Math.max(0, (row.duplicateFlagCount ?? 0) + delta),
  }
  await save(store)
}

export { MONETIZATION_MIN_TRUST_SCORE, isMonetizationUnlocked } from "@/lib/trustScore"
