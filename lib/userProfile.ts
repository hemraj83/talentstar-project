import path from "path"
import type { TalentCategory } from "@/lib/types"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { withFileLock } from "@/lib/fileLock"
import { invalidatePersonalizedFeedCache } from "@/lib/personalizedFeedCache"

const PROFILE_JSON = path.join(process.cwd(), "data", "user-profiles.json")
const MAX_WATCH_HISTORY = 200
const MAX_RECENT_CREATORS = 12
const MAX_RECENT_CATEGORIES = 8

export type UserProfileWatchEntry = {
  videoId: string
  category: TalentCategory
  watchSeconds: number
  atISO: string
}

export type PreferredDurationBand = "short" | "medium" | "long" | "mixed"

export type UserProfile = {
  userId: string
  watchHistory: UserProfileWatchEntry[]
  /** Affinity from likes + strong watch signals */
  likedCategories: Partial<Record<TalentCategory, number>>
  /** Cumulative engagement (watch + like + comment + tip − skip) */
  engagementScore: number
  preferredDuration: PreferredDurationBand
  /** Hour 0–23 → session count (for active-time personalization) */
  activeTimeSlots: Partial<Record<number, number>>
  /** Anti-boredom: recent creators seen */
  recentCreatorIds: string[]
  /** Anti-boredom: recent categories */
  recentCategories: TalentCategory[]
  skipCountByCategory: Partial<Record<TalentCategory, number>>
  lastSessionAtISO?: string
  updatedAtISO: string
}

type FileShape = { version: 1; users: Record<string, UserProfile> }

const DEFAULT_FILE: FileShape = { version: 1, users: {} }

function emptyProfile(userId: string): UserProfile {
  return {
    userId,
    watchHistory: [],
    likedCategories: {},
    engagementScore: 0,
    preferredDuration: "mixed",
    activeTimeSlots: {},
    recentCreatorIds: [],
    recentCategories: [],
    skipCountByCategory: {},
    updatedAtISO: new Date().toISOString(),
  }
}

async function loadFile(): Promise<FileShape> {
  const parsed = await safeRead<FileShape>(PROFILE_JSON, DEFAULT_FILE)
  return parsed?.version === 1 && typeof parsed.users === "object" ? parsed : DEFAULT_FILE
}

async function saveFile(file: FileShape): Promise<void> {
  await safeWrite(PROFILE_JSON, file)
}

function recomputePreferredDuration(profile: UserProfile): void {
  const aff = profile.likedCategories
  const total = Object.values(aff).reduce((s, n) => s + (n ?? 0), 0)
  if (total < 2) {
    profile.preferredDuration = "mixed"
    return
  }
  profile.preferredDuration = "mixed"
}

function bumpHour(profile: UserProfile): void {
  const h = new Date().getHours()
  profile.activeTimeSlots[h] = (profile.activeTimeSlots[h] ?? 0) + 1
  profile.lastSessionAtISO = new Date().toISOString()
}

export async function getUserProfile(userId: string): Promise<UserProfile> {
  const file = await loadFile()
  const p = file.users[userId]
  if (!p) return emptyProfile(userId)
  return JSON.parse(JSON.stringify(p)) as UserProfile
}

/** In-memory template for cold / anonymous users (not persisted). */
export function createAnonymousProfile(): UserProfile {
  return emptyProfile("__anon__")
}

async function persistProfile(profile: UserProfile, invalidate = true): Promise<void> {
  profile.updatedAtISO = new Date().toISOString()
  const file = await loadFile()
  file.users[profile.userId] = profile
  await saveFile(file)
  if (invalidate) invalidatePersonalizedFeedCache(profile.userId)
}

async function mutateUserProfile(
  userId: string,
  mutate: (profile: UserProfile) => void | Promise<void>,
  invalidate = true,
): Promise<void> {
  await withFileLock(`${PROFILE_JSON}:txn`, async () => {
    const file = await loadFile()
    const profile = file.users[userId] ? (JSON.parse(JSON.stringify(file.users[userId])) as UserProfile) : emptyProfile(userId)
    await mutate(profile)
    profile.updatedAtISO = new Date().toISOString()
    file.users[userId] = profile
    await saveFile(file)
  })
  if (invalidate) invalidatePersonalizedFeedCache(userId)
}

/** Incremental watch (delta seconds) — called from /api/watch-time */
export async function recordProfileWatchSegment(
  userId: string,
  videoId: string,
  category: TalentCategory,
  seconds: number,
): Promise<void> {
  const safe = Math.max(0, Math.min(60 * 60 * 6, seconds))
  if (safe <= 0) return
  await mutateUserProfile(userId, async (profile) => {
    profile.watchHistory.push({
      videoId,
      category,
      watchSeconds: safe,
      atISO: new Date().toISOString(),
    })
    if (profile.watchHistory.length > MAX_WATCH_HISTORY) {
      profile.watchHistory = profile.watchHistory.slice(-MAX_WATCH_HISTORY)
    }
    profile.engagementScore += Math.min(8, safe / 30)
    bumpHour(profile)
    recomputePreferredDuration(profile)
  })
}

/** Like on a video */
export async function recordProfileLike(userId: string, category: TalentCategory): Promise<void> {
  await mutateUserProfile(userId, async (profile) => {
    profile.likedCategories[category] = (profile.likedCategories[category] ?? 0) + 4
    profile.engagementScore += 6
    bumpHour(profile)
  })
}

/** Comment on a video */
export async function recordProfileComment(userId: string, category: TalentCategory): Promise<void> {
  await mutateUserProfile(userId, async (profile) => {
    profile.likedCategories[category] = (profile.likedCategories[category] ?? 0) + 2
    profile.engagementScore += 5
    bumpHour(profile)
  })
}

/** Tip (coins) — strong monetization signal */
export async function recordProfileTip(
  userId: string,
  category: TalentCategory,
  coins: number,
): Promise<void> {
  await mutateUserProfile(userId, async (profile) => {
    const bump = Math.min(12, Math.log1p(coins))
    profile.likedCategories[category] = (profile.likedCategories[category] ?? 0) + bump
    profile.engagementScore += Math.min(25, coins / 50)
    bumpHour(profile)
  })
}

/** Skip / bounce — negative signal for category */
export async function recordProfileSkip(
  userId: string,
  category: TalentCategory,
  videoId: string,
): Promise<void> {
  await mutateUserProfile(userId, async (profile) => {
    profile.skipCountByCategory[category] = (profile.skipCountByCategory[category] ?? 0) + 1
    profile.likedCategories[category] = Math.max(
      0,
      (profile.likedCategories[category] ?? 0) - 1.5,
    )
    profile.engagementScore = Math.max(0, profile.engagementScore - 2)
    bumpHour(profile)
  })
}

/** Track served impressions for anti-boredom (call from feed client or API when returning feed) */
export async function recordProfileImpressions(
  userId: string,
  items: { creatorId: string; category: TalentCategory }[],
): Promise<void> {
  if (items.length === 0) return
  await mutateUserProfile(
    userId,
    async (profile) => {
      for (const it of items) {
        if (!profile.recentCreatorIds.includes(it.creatorId)) {
          profile.recentCreatorIds.push(it.creatorId)
        }
        if (!profile.recentCategories.includes(it.category)) {
          profile.recentCategories.push(it.category)
        }
      }
      profile.recentCreatorIds = profile.recentCreatorIds.slice(-MAX_RECENT_CREATORS)
      profile.recentCategories = profile.recentCategories.slice(-MAX_RECENT_CATEGORIES)
    },
    false,
  )
}
