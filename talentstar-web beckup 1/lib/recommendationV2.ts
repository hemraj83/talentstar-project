import type { Creator, TalentCategory, TalentVideo } from "@/lib/types"
import { trendingScore } from "@/lib/feedTrending"
import { forYouTimeDecay } from "@/lib/forYouScore"
import { spotlightProgramForVideo } from "@/lib/talentPrograms"
import { aiViralMultiplier } from "@/lib/aiViralEngine"
import { createAnonymousProfile, getUserProfile, type UserProfile } from "@/lib/userProfile"
import { getUserTaste, type UserTaste } from "@/lib/userTasteStore"
import {
  getPersonalizedFeedEntry,
  setPersonalizedFeedEntry,
} from "@/lib/personalizedFeedCache"
import { computeAdvancedRecScore } from "@/lib/advancedFeedScore"
import { emptyUserSignals, getUserSignals, type UserSignalsData } from "@/lib/userSignals"
import { getFollowing } from "@/lib/followStore"

export { invalidatePersonalizedFeedCache } from "@/lib/personalizedFeedCache"

const RELATED: Partial<Record<TalentCategory, TalentCategory[]>> = {
  singing: ["voice"],
  dance: ["gymnastics", "yoga"],
  acting: ["comedy", "voice"],
  comedy: ["acting"],
  magic: ["unique"],
  gymnastics: ["dance", "yoga"],
  yoga: ["gymnastics", "dance"],
  voice: ["singing", "acting"],
  math: ["unique", "magic"],
  unique: ["magic", "math"],
  inspiring: ["singing", "dance", "acting", "unique", "limitless"],
  limitless: ["inspiring", "unique", "singing", "dance"],
}

function isRelated(a: TalentCategory, b: TalentCategory): boolean {
  return RELATED[a]?.includes(b) ?? RELATED[b]?.includes(a) ?? false
}

const NEW_CREATOR_FOLLOWERS_MAX = 5_000
const NEW_VIDEO_MAX_DAYS = 30

function isNewCreator(creator: Creator | undefined): boolean {
  if (!creator) return false
  return creator.followers < NEW_CREATOR_FOLLOWERS_MAX
}

function isNewVideo(v: TalentVideo): boolean {
  const t = Date.parse(v.createdAtISO)
  if (!Number.isFinite(t)) return false
  const days = (Date.now() - t) / (1000 * 60 * 60 * 24)
  return days <= NEW_VIDEO_MAX_DAYS
}

function norm(v: number, max: number): number {
  if (max <= 0) return 0
  return Math.min(1, Math.max(0, v / max))
}

function categoryMatchStrength(profile: UserProfile, category: TalentCategory): number {
  const direct = profile.likedCategories[category] ?? 0
  let related = 0
  for (const [c, w] of Object.entries(profile.likedCategories)) {
    if (isRelated(c as TalentCategory, category)) related += w * 0.35
  }
  const skips = profile.skipCountByCategory[category] ?? 0
  const skipPenalty = Math.min(0.6, skips * 0.1)
  return Math.max(0, direct + related - skipPenalty)
}

function diversityPenalty(profile: UserProfile, v: TalentVideo): number {
  let p = 0
  if (profile.recentCreatorIds.includes(v.creatorId)) p += 0.65
  if (profile.recentCategories.includes(v.category)) p += 0.35
  return Math.min(1, p)
}

function sessionRecencyBoost(profile: UserProfile): number {
  if (!profile.lastSessionAtISO) return 1
  const ms = Date.now() - Date.parse(profile.lastSessionAtISO)
  if (!Number.isFinite(ms)) return 1
  const min = ms / (1000 * 60)
  if (min < 20) return 1.18
  return 1
}

function activeHourBoost(profile: UserProfile): number {
  const h = new Date().getHours()
  const slot = profile.activeTimeSlots[h] ?? 0
  const peak = Math.max(1, ...Object.values(profile.activeTimeSlots).map((n) => n ?? 0))
  if (slot >= peak * 0.5 && peak > 2) return 1.12
  return 1
}

function specialProgramMultiplier(v: TalentVideo, creator: Creator | undefined): number {
  const p = spotlightProgramForVideo(v, creator)
  if (p === "limitless") return 1.25
  if (p === "inspiring") return 1.2
  return 1
}

function newCreatorBoost(v: TalentVideo, creator: Creator | undefined): number {
  if (isNewCreator(creator) || isNewVideo(v)) return 1.15
  return 1
}

export type ScoreBreakdown = {
  raw: number
  watchTerm: number
  likesTerm: number
  catTerm: number
  trendTerm: number
  recencyTerm: number
  divTerm: number
}

export function computePersonalizedScore(
  v: TalentVideo,
  profile: UserProfile,
  creator: Creator | undefined,
  maxTrend: number,
  maxAffinity: number,
  trustMult: number,
): { score: number; breakdown: ScoreBreakdown } {
  const watchTerm = norm(Math.log1p(v.stats.watchTimeSeconds), Math.log1p(5_000_000))
  const likesTerm = norm(Math.log1p(v.stats.likes), Math.log1p(500_000))
  const catRaw = categoryMatchStrength(profile, v.category)
  const catTerm = norm(catRaw, Math.max(1, maxAffinity))
  const trendRaw = trendingScore(v, creator)
  const trendTerm = norm(trendRaw, Math.max(1, maxTrend))
  const recencyTerm = forYouTimeDecay(v.createdAtISO)
  const div = diversityPenalty(profile, v)

  let score =
    watchTerm * 0.3 +
    likesTerm * 0.2 +
    catTerm * 0.2 +
    trendTerm * 0.15 +
    recencyTerm * 0.1 +
    div * -0.05

  score *= sessionRecencyBoost(profile)
  score *= activeHourBoost(profile)
  score *= specialProgramMultiplier(v, creator)
  score *= newCreatorBoost(v, creator)
  score *= aiViralMultiplier(v, trustMult)

  return {
    score,
    breakdown: {
      raw: score,
      watchTerm,
      likesTerm,
      catTerm,
      trendTerm,
      recencyTerm,
      divTerm: div,
    },
  }
}

function mergeProfileWithTaste(profile: UserProfile, taste: UserTaste | null): UserProfile {
  if (!taste) return profile
  const merged: UserProfile = {
    ...profile,
    likedCategories: { ...profile.likedCategories },
  }
  for (const [c, w] of Object.entries(taste.categoryAffinity)) {
    const k = c as TalentCategory
    merged.likedCategories[k] = (merged.likedCategories[k] ?? 0) + (w ?? 0) * 0.45
  }
  return merged
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * 70% exploitation (interest-aligned), 30% exploration (diverse / lower-match but strong).
 */
export function buildPersonalizedRanking(
  videos: TalentVideo[],
  profile: UserProfile,
  creatorById: Map<string, Creator>,
  trustByCreator: Map<string, number>,
  limit = 20,
): TalentVideo[] {
  if (videos.length === 0) return []

  const maxTrend = Math.max(1e-6, ...videos.map((v) => trendingScore(v, creatorById.get(v.creatorId))))
  let maxAffinity = 1
  for (const v of videos) {
    maxAffinity = Math.max(maxAffinity, categoryMatchStrength(profile, v.category))
  }

  const scored = videos.map((v) => {
    const creator = creatorById.get(v.creatorId)
    const trust = trustByCreator.get(v.creatorId) ?? 1
    const { score } = computePersonalizedScore(v, profile, creator, maxTrend, maxAffinity, trust)
    const catStrength = categoryMatchStrength(profile, v.category)
    return { v, score, catStrength }
  })

  const byInterest = [...scored].sort((a, b) => b.catStrength - a.catStrength)
  const byScore = [...scored].sort((a, b) => b.score - a.score)

  const exploitN = Math.max(1, Math.round(limit * 0.7))
  const exploreN = limit - exploitN

  const exploitPool = byInterest.slice(0, Math.min(byInterest.length, Math.ceil(videos.length * 0.85)))
  const explorePool = byScore.filter(
    (x) => x.catStrength < maxAffinity * 0.45 || x.score > byScore[Math.floor(byScore.length * 0.35)]?.score,
  )

  const exploitPick: TalentVideo[] = []
  const seen = new Set<string>()
  const addFrom = (pool: typeof scored) => {
    for (const item of pool) {
      if (exploitPick.length >= exploitN) break
      if (seen.has(item.v.id)) continue
      const last = exploitPick[exploitPick.length - 1]?.creatorId
      if (item.v.creatorId === last) continue
      exploitPick.push(item.v)
      seen.add(item.v.id)
    }
  }
  addFrom(exploitPool.sort((a, b) => b.score - a.score))
  if (exploitPick.length < exploitN) {
    addFrom(byScore)
  }

  const explorePick: TalentVideo[] = []
  const exploreShuffled = shuffle(
    explorePool.filter((x) => !seen.has(x.v.id)).sort((a, b) => b.score - a.score),
  )
  for (const item of exploreShuffled) {
    if (explorePick.length >= exploreN) break
    explorePick.push(item.v)
    seen.add(item.v.id)
  }

  if (explorePick.length < exploreN) {
    for (const item of byScore) {
      if (explorePick.length >= exploreN) break
      if (seen.has(item.v.id)) continue
      explorePick.push(item.v)
      seen.add(item.v.id)
    }
  }

  const merged = [...exploitPick, ...explorePick].slice(0, limit)
  if (merged.length < limit) {
    for (const item of byScore) {
      if (merged.length >= limit) break
      if (merged.some((m) => m.id === item.v.id)) continue
      merged.push(item.v)
    }
  }

  return rotateCategories(merged)
}

/**
 * Primary home-feed ranking: weighted watch / likes / recency / follow (see `computeAdvancedRecScore`).
 * Blends AI trust as a light multiplier for quality.
 */
export function buildAdvancedPersonalizedRanking(
  videos: TalentVideo[],
  userSignals: UserSignalsData,
  followedCreatorIds: Set<string>,
  trustByCreator: Map<string, number>,
  maxResults = 2_000,
): TalentVideo[] {
  if (videos.length === 0) return []

  const scored = videos.map((v) => {
    const userWatch = userSignals.videos[v.id]?.watchTimeSeconds ?? 0
    const isFollowing = followedCreatorIds.has(v.creatorId)
    let score = computeAdvancedRecScore(v, { userWatchSeconds: userWatch, isFollowing })
    const trustMult = trustByCreator.get(v.creatorId) ?? 1
    score *= trustMult
    return { v, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored.slice(0, maxResults).map((x) => x.v)
}

/** Reduce back-to-back same category */
function rotateCategories(videos: TalentVideo[]): TalentVideo[] {
  const out: TalentVideo[] = []
  const pool = [...videos]
  while (pool.length) {
    let idx = pool.findIndex((v, i) => i === 0 || v.category !== out[out.length - 1]?.category)
    if (idx < 0) idx = 0
    out.push(pool.splice(idx, 1)[0])
  }
  return out
}

export function getPersonalizedFeedCacheKey(userId: string | null, origin: string): string {
  return `pfeed|${origin}|${userId ?? "anon"}`
}

export type PersonalizedFeedResult = {
  videos: TalentVideo[]
  hasMore: boolean
}

export async function getPersonalizedFeedVideos(
  userId: string | null,
  videos: TalentVideo[],
  creatorById: Map<string, Creator>,
  trustByCreator: Map<string, number>,
  origin: string,
  limit = 20,
  offset = 0,
  extraExcludeIds?: Set<string>,
): Promise<PersonalizedFeedResult> {
  const key = getPersonalizedFeedCacheKey(userId, origin)
  const excludeMerge = new Set<string>([
    ...(extraExcludeIds ? Array.from(extraExcludeIds) : []),
  ])
  const skipCache = excludeMerge.size > 0

  if (!skipCache) {
    const cached = getPersonalizedFeedEntry(key)
    if (cached && cached.length > 0) {
      const slice = cached.slice(offset, offset + limit)
      return { videos: slice, hasMore: offset + slice.length < cached.length }
    }
  }

  const signals = userId ? await getUserSignals(userId) : emptyUserSignals()
  const following = userId ? await getFollowing(userId) : []
  const followedSet = new Set(following)

  const notInterested = new Set<string>([
    ...(signals.notInterestedVideoIds ?? []),
    ...excludeMerge,
  ])

  const filtered = videos.filter((v) => !notInterested.has(v.id))

  const ranked = buildAdvancedPersonalizedRanking(
    filtered,
    signals,
    followedSet,
    trustByCreator,
    2_000,
  )

  if (!skipCache && offset === 0) {
    setPersonalizedFeedEntry(key, ranked)
  }

  const slice = ranked.slice(offset, offset + limit)
  return { videos: slice, hasMore: offset + slice.length < ranked.length }
}
