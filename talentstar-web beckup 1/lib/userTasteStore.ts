import path from "path"
import type { TalentCategory } from "@/lib/types"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { invalidateRecommendationCacheForUser } from "@/lib/recommendation"
import { recordProfileLike, recordProfileWatchSegment } from "@/lib/userProfile"

const TASTE_JSON = path.join(process.cwd(), "data", "user-taste.json")

export type UserTaste = {
  /** Per-video watch accumulation (for history / future use) */
  watchByVideo: Record<
    string,
    { seconds: number; lastAtISO: string; category: TalentCategory }
  >
  /** Soft affinity score per category (likes + watch time) */
  categoryAffinity: Partial<Record<TalentCategory, number>>
}

type TasteFile = {
  version: 1
  users: Record<string, UserTaste>
}

function emptyTaste(): UserTaste {
  return { watchByVideo: {}, categoryAffinity: {} }
}

const DEFAULT_FILE: TasteFile = { version: 1, users: {} }

async function loadFile(): Promise<TasteFile> {
  const parsed = await safeRead<TasteFile>(TASTE_JSON, DEFAULT_FILE)
  return parsed && parsed.version === 1 && typeof parsed.users === "object" ? parsed : DEFAULT_FILE
}

async function saveFile(file: TasteFile): Promise<void> {
  await safeWrite(TASTE_JSON, file)
}

function getOrCreateUser(file: TasteFile, userId: string): UserTaste {
  if (!file.users[userId]) file.users[userId] = emptyTaste()
  return file.users[userId]
}

export async function getUserTaste(userId: string): Promise<UserTaste> {
  const file = await loadFile()
  if (!file.users[userId]) return emptyTaste()
  return JSON.parse(JSON.stringify(file.users[userId])) as UserTaste
}

/** Record watch segment for personalization (MVP: affinity from category + history). */
export async function recordUserWatchSegment(
  userId: string,
  videoId: string,
  category: TalentCategory,
  seconds: number,
): Promise<void> {
  const safe = Math.max(0, Math.min(60 * 60 * 6, seconds))
  if (safe <= 0) return

  const file = await loadFile()
  const taste = getOrCreateUser(file, userId)
  const prev = taste.watchByVideo[videoId]
  taste.watchByVideo[videoId] = {
    seconds: (prev?.seconds ?? 0) + safe,
    lastAtISO: new Date().toISOString(),
    category,
  }
  // ~+1 affinity per ~2 minutes watched in this category (capped growth per call)
  const bump = Math.min(2, safe / 120)
  taste.categoryAffinity[category] = Math.max(
    0,
    (taste.categoryAffinity[category] ?? 0) + bump,
  )
  await saveFile(file)
  await recordProfileWatchSegment(userId, videoId, category, safe).catch(() => {})
}

/** Adjust category affinity on like / unlike. */
export async function adjustCategoryAffinityForLike(
  userId: string,
  category: TalentCategory,
  delta: number,
): Promise<void> {
  const file = await loadFile()
  const taste = getOrCreateUser(file, userId)
  taste.categoryAffinity[category] = Math.max(
    0,
    (taste.categoryAffinity[category] ?? 0) + delta,
  )
  await saveFile(file)
  invalidateRecommendationCacheForUser(userId)
  if (delta > 0) {
    void recordProfileLike(userId, category).catch(() => {})
  }
}
