/**
 * Tip trigger data: chat unlock, fan badges, per-video leaderboard, weekly leaderboard, streak rewards.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const TIP_TRIGGERS_JSON = path.join(process.cwd(), "data", "tip-triggers.json")

type UserCreatorTips = Record<string, Record<string, number>>
type UserVideoTips = Record<string, Record<string, number>>
type ChatUnlocks = Record<string, Record<string, true>>
/** weekKey (ISO year-week) → creatorId → userId → coins */
type WeeklyTips = Record<string, Record<string, Record<string, number>>>
type TipStreakRow = { lastDay: string; streak: number }
type StreakClaims = Record<string, Record<number, true>>

type Store = {
  version: number
  userCreatorTips: UserCreatorTips
  userVideoTips: UserVideoTips
  chatUnlocks: ChatUnlocks
  weeklyTips: WeeklyTips
  /** `${fromUserId}::${toCreatorId}` */
  tipStreaks: Record<string, TipStreakRow>
  streakBonusClaimed: StreakClaims
}

const DEFAULT_STORE: Store = {
  version: 2,
  userCreatorTips: {},
  userVideoTips: {},
  chatUnlocks: {},
  weeklyTips: {},
  tipStreaks: {},
  streakBonusClaimed: {},
}

function streakKey(fromUserId: string, toCreatorId: string): string {
  return `${fromUserId}::${toCreatorId}`
}

/** UTC calendar day YYYY-MM-DD */
export function utcTipDay(d = new Date()): string {
  return d.toISOString().slice(0, 10)
}

/** ISO week key e.g. 2025-W12 */
export function getIsoWeekKey(d = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const dayNum = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`
}

function daysBetweenUtc(a: string, b: string): number {
  const ta = new Date(`${a}T12:00:00.000Z`).getTime()
  const tb = new Date(`${b}T12:00:00.000Z`).getTime()
  return Math.round((tb - ta) / 86400000)
}

const STREAK_MILESTONES = [
  { days: 3, bonus: 75 },
  { days: 7, bonus: 200 },
  { days: 14, bonus: 500 },
  { days: 30, bonus: 1500 },
] as const

function pruneWeeklyTips(store: Store): void {
  const keys = Object.keys(store.weeklyTips).sort()
  if (keys.length <= 10) return
  for (const k of keys.slice(0, keys.length - 10)) {
    delete store.weeklyTips[k]
  }
}

function normalizeStore(raw: unknown): Store {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_STORE }
  const o = raw as Partial<Store>
  return {
    version: 2,
    userCreatorTips: typeof o.userCreatorTips === "object" && o.userCreatorTips ? o.userCreatorTips : {},
    userVideoTips: typeof o.userVideoTips === "object" && o.userVideoTips ? o.userVideoTips : {},
    chatUnlocks: typeof o.chatUnlocks === "object" && o.chatUnlocks ? o.chatUnlocks : {},
    weeklyTips:
      typeof o.weeklyTips === "object" && o.weeklyTips
        ? (o.weeklyTips as WeeklyTips)
        : {},
    tipStreaks:
      typeof o.tipStreaks === "object" && o.tipStreaks ? (o.tipStreaks as Record<string, TipStreakRow>) : {},
    streakBonusClaimed:
      typeof o.streakBonusClaimed === "object" && o.streakBonusClaimed
        ? (o.streakBonusClaimed as StreakClaims)
        : {},
  }
}

async function load(): Promise<Store> {
  const parsed = await safeRead<unknown>(TIP_TRIGGERS_JSON, DEFAULT_STORE)
  return normalizeStore(parsed)
}

async function save(store: Store): Promise<void> {
  store.version = 2
  await safeWrite(TIP_TRIGGERS_JSON, store)
}

export type TipRecordResult = {
  streak: number
  bonusCoins: number
  milestoneReached: number | null
}

function applyWeeklyTip(store: Store, weekKey: string, toCreatorId: string, fromUserId: string, amount: number) {
  if (!store.weeklyTips[weekKey]) store.weeklyTips[weekKey] = {}
  if (!store.weeklyTips[weekKey][toCreatorId]) store.weeklyTips[weekKey][toCreatorId] = {}
  const m = store.weeklyTips[weekKey][toCreatorId]
  m[fromUserId] = (m[fromUserId] ?? 0) + amount
  pruneWeeklyTips(store)
}

function applyStreak(
  store: Store,
  fromUserId: string,
  toCreatorId: string,
): { streak: number; bonusCoins: number; milestoneReached: number | null } {
  const k = streakKey(fromUserId, toCreatorId)
  const today = utcTipDay()
  const prev = store.tipStreaks[k]

  let nextStreak: number
  if (!prev) {
    nextStreak = 1
  } else if (prev.lastDay === today) {
    nextStreak = prev.streak
  } else {
    const diff = daysBetweenUtc(prev.lastDay, today)
    if (diff === 1) nextStreak = prev.streak + 1
    else nextStreak = 1
  }

  store.tipStreaks[k] = { lastDay: today, streak: nextStreak }

  let bonusCoins = 0
  let milestoneReached: number | null = null
  if (!store.streakBonusClaimed[k]) store.streakBonusClaimed[k] = {}

  for (const { days, bonus } of STREAK_MILESTONES) {
    if (nextStreak !== days) continue
    if (store.streakBonusClaimed[k][days]) continue
    store.streakBonusClaimed[k][days] = true
    bonusCoins += bonus
    milestoneReached = days
  }

  return { streak: nextStreak, bonusCoins, milestoneReached }
}

/**
 * Record a tip and update weekly + streak rewards (single save).
 */
export async function recordTip(
  fromUserId: string,
  toCreatorId: string,
  amount: number,
  videoId?: string | null,
): Promise<TipRecordResult> {
  const store = await load()

  if (!store.userCreatorTips[fromUserId]) store.userCreatorTips[fromUserId] = {}
  store.userCreatorTips[fromUserId][toCreatorId] =
    (store.userCreatorTips[fromUserId][toCreatorId] ?? 0) + amount

  if (videoId) {
    if (!store.userVideoTips[fromUserId]) store.userVideoTips[fromUserId] = {}
    const key = `${toCreatorId}:${videoId}`
    store.userVideoTips[fromUserId][key] =
      (store.userVideoTips[fromUserId][key] ?? 0) + amount
  }

  if (amount >= 100) {
    if (!store.chatUnlocks[fromUserId]) store.chatUnlocks[fromUserId] = {}
    store.chatUnlocks[fromUserId][toCreatorId] = true
  }

  applyWeeklyTip(store, getIsoWeekKey(), toCreatorId, fromUserId, amount)
  const streakResult = applyStreak(store, fromUserId, toCreatorId)

  await save(store)
  return streakResult
}

/** Read-only streak for UI (after tips already recorded). */
export async function getTipStreak(fromUserId: string, toCreatorId: string): Promise<number> {
  const store = await load()
  return store.tipStreaks[streakKey(fromUserId, toCreatorId)]?.streak ?? 0
}

/** Top tippers to a creator in the current ISO week. */
export async function getWeeklyLeaderboardForCreator(
  creatorId: string,
  limit = 10,
): Promise<{ userId: string; amount: number }[]> {
  const store = await load()
  const weekKey = getIsoWeekKey()
  const byUser = store.weeklyTips[weekKey]?.[creatorId]
  if (!byUser) return []
  const entries = Object.entries(byUser).map(([userId, amount]) => ({ userId, amount }))
  return entries.sort((a, b) => b.amount - a.amount).slice(0, limit)
}

/** Check if user is #1 this week for this creator. */
export async function isWeeklyTopSupporter(userId: string, creatorId: string): Promise<boolean> {
  const top = await getWeeklyLeaderboardForCreator(creatorId, 1)
  return top.length > 0 && top[0].userId === userId
}

/** Check if user has chat unlocked with creator (tipped ≥ 100) */
export async function hasChatUnlock(userId: string, creatorId: string): Promise<boolean> {
  const store = await load()
  return Boolean(store.chatUnlocks[userId]?.[creatorId])
}

/** Get total tips from user to creator (for fan badge) */
export async function getTotalTipsToCreator(userId: string, creatorId: string): Promise<number> {
  const store = await load()
  return store.userCreatorTips[userId]?.[creatorId] ?? 0
}

/** Total Star Coins this user has sent as tips (all creators), before current tip is recorded. */
export async function getTotalTipsSentByUser(fromUserId: string): Promise<number> {
  const store = await load()
  const byCreator = store.userCreatorTips[fromUserId]
  if (!byCreator) return 0
  return Object.values(byCreator).reduce((a, b) => a + b, 0)
}

/** Get fan badge tier for user-creator relationship */
export type FanBadgeTier = "none" | "bronze" | "silver" | "gold" | "vip"

const BADGE_THRESHOLDS = {
  bronze: 1000,
  silver: 5000,
  gold: 20000,
  vip: 100000,
} as const

export function getFanBadgeTier(totalCoins: number): FanBadgeTier {
  if (totalCoins >= BADGE_THRESHOLDS.vip) return "vip"
  if (totalCoins >= BADGE_THRESHOLDS.gold) return "gold"
  if (totalCoins >= BADGE_THRESHOLDS.silver) return "silver"
  if (totalCoins >= BADGE_THRESHOLDS.bronze) return "bronze"
  return "none"
}

/** Get top supporters for a video (by total coins sent to that video) */
export async function getTopSupportersForVideo(
  creatorId: string,
  videoId: string,
  limit = 3,
): Promise<{ userId: string; amount: number }[]> {
  const store = await load()
  const key = `${creatorId}:${videoId}`
  const entries: { userId: string; amount: number }[] = []
  for (const [userId, tips] of Object.entries(store.userVideoTips)) {
    const amt = tips[key] ?? 0
    if (amt > 0) entries.push({ userId, amount: amt })
  }
  return entries.sort((a, b) => b.amount - a.amount).slice(0, limit)
}
