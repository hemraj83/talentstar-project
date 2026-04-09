/**
 * Database abstraction layer.
 * JSON fallback for dev; structure ready for Supabase/PostgreSQL.
 */

import path from "path"
import { promises as fs } from "fs"
import type { CreatorTalentType, TalentCategory } from "@/lib/types"
import type { ContentOrigin } from "@/lib/contentOrigin"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { getWalletStore } from "@/lib/walletStore"
import type {
  ReleaseLockedFundsResult,
  TransactionRecord,
  TransactionSplit,
  WalletOp,
  WalletRecord,
} from "@/lib/walletStore"
export type { WalletBalanceKey, WalletBalances } from "@/lib/walletBalances"
export type {
  ReleaseLockedFundsResult,
  TransactionRecord,
  TransactionSplit,
  WalletOp,
  WalletRecord,
} from "@/lib/walletStore"

// ─── Types (DB-compatible) ─────────────────────────────────────────────────

/** Video record - maps to videos table in Supabase */
export type VideoRecord = {
  id: string
  /** Creator uid (same identity used by auth + follow graph). */
  uid?: string
  /** Creator username snapshot for fast profile links in feed. */
  username?: string
  /** Creator avatar snapshot for cards/feed. */
  userProfilePic?: string
  title: string
  description: string
  videoUrl: string
  thumbnailUrl: string
  /** When set, attributes upload to this creator (AI Trust, analytics). Defaults to "upload" in UI mapping. */
  creatorId?: string
  /** Content DNA exact hash (sha256) for repost protection. */
  contentHash?: string
  /** Content DNA simhash (64-bit hex) for modified-duplicate detection. */
  contentSimHash?: string
  category?: TalentCategory
  secondaryTags?: CreatorTalentType[]
  durationSeconds?: number
  createdAt: string
  isLocked?: boolean
  unlockPrice?: number
  /** Social counters / quick stats. */
  likes?: string[]
  likesCount?: number
  commentsCount?: number
  sharesCount?: number
  views?: number
  /** Immutable after first save. Real uploads vs AI Creator Studio pipeline. */
  contentOrigin?: ContentOrigin
  /** Human upload shape: solo vs group (AI rows omit; use contentOrigin ai_generated). */
  contentType?: "solo" | "group"
}

/** User signals - maps to user_signals table (or JSONB) */
export type UserSignalsRecord = {
  videos: Record<string, {
    category: TalentCategory
    watchTimeSeconds: number
    durationSeconds: number
    completed: boolean
    skipped: boolean
    rewatchCount: number
    liked: boolean
    shared: boolean
    lastWatchedAtISO: string
  }>
  recentVideoIds: string[]
  recentSkips: { videoId: string; category: TalentCategory; atISO: string }[]
  skipStreak: number
  watchStreak: number
  topCategories: { category: TalentCategory; watchSec: number }[]
  totalWatchSec: number
  shortWatchSec: number
  longWatchSec: number
  activeHours: number[]
  updatedAtISO: string
  /** Videos explicitly dismissed from feeds (Not interested). */
  notInterestedVideoIds?: string[]
  /** Recent scroll-depth samples on feed surfaces (0–1). */
  feedScrollSamples?: { depth: number; atISO: string }[]
}

// ─── Async mutex (no race conditions) ──────────────────────────────────────

const mutexQueues = new Map<string, Promise<unknown>>()

async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = mutexQueues.get(key) ?? Promise.resolve()
  let resolveNext!: () => void
  const next = new Promise<void>((r) => { resolveNext = r })
  mutexQueues.set(key, prev.then(() => next))

  await prev
  try {
    return await fn()
  } finally {
    resolveNext()
  }
}

// ─── Adapter interface (future: SupabaseAdapter) ────────────────────────────

export type DataAdapter = {
  getVideos(): Promise<VideoRecord[]>
  saveVideo(video: VideoRecord): Promise<void>
  saveVideos(list: VideoRecord[]): Promise<void>
  getUserSignals(userId: string): Promise<UserSignalsRecord | null>
  saveUserSignals(userId: string, data: UserSignalsRecord): Promise<void>
}

// ─── JSON adapter (dev fallback) ────────────────────────────────────────────

const DATA_DIR = path.join(process.cwd(), "data")
const VIDEOS_JSON = path.join(DATA_DIR, "uploads.json")
/** AI-generated uploads only — separate metadata store from real `uploads.json`. */
const AI_VIDEOS_JSON = path.join(DATA_DIR, "ai-uploads.json")
const SIGNALS_JSON = path.join(DATA_DIR, "user-signals.json")

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
}

function readVideosRaw(): Promise<VideoRecord[]> {
  return safeRead<VideoRecord[]>(VIDEOS_JSON, []).then((data) =>
    Array.isArray(data) ? data : [],
  )
}

function writeVideosRaw(list: VideoRecord[]): Promise<void> {
  return ensureDataDir().then(() => safeWrite(VIDEOS_JSON, list))
}

function readAiVideosRaw(): Promise<VideoRecord[]> {
  return safeRead<VideoRecord[]>(AI_VIDEOS_JSON, []).then((data) =>
    Array.isArray(data) ? data : [],
  )
}

function writeAiVideosRaw(list: VideoRecord[]): Promise<void> {
  return ensureDataDir().then(() => safeWrite(AI_VIDEOS_JSON, list))
}

function isAiVideoRecord(v: VideoRecord): boolean {
  return v.contentOrigin === "ai_generated"
}

function readSignalsRaw(): Promise<{ version: number; users: Record<string, UserSignalsRecord> }> {
  return safeRead<{ version?: number; users?: Record<string, UserSignalsRecord> }>(
    SIGNALS_JSON,
    { version: 1, users: {} },
  ).then((parsed) =>
    parsed?.users && typeof parsed.users === "object"
      ? { version: parsed.version ?? 1, users: parsed.users }
      : { version: 1, users: {} },
  )
}

function writeSignalsRaw(file: { version: number; users: Record<string, UserSignalsRecord> }): Promise<void> {
  return ensureDataDir().then(() => safeWrite(SIGNALS_JSON, file))
}

const jsonAdapter: DataAdapter = {
  async getVideos(): Promise<VideoRecord[]> {
    return withLock("videos", async () => {
      const real = await readVideosRaw()
      const ai = await readAiVideosRaw()
      return [...real, ...ai]
    })
  },

  async saveVideo(video: VideoRecord): Promise<void> {
    return withLock("videos", async () => {
      const real = await readVideosRaw()
      const ai = await readAiVideosRaw()
      const idxReal = real.findIndex((v) => v.id === video.id)
      const idxAi = ai.findIndex((v) => v.id === video.id)
      const targetAi = isAiVideoRecord(video)

      if (idxReal >= 0 && idxAi >= 0) {
        throw new Error("Duplicate video id across stores")
      }
      if (idxReal >= 0 && targetAi) {
        throw new Error("contentOrigin is immutable after publish")
      }
      if (idxAi >= 0 && !targetAi) {
        throw new Error("contentOrigin is immutable after publish")
      }

      if (targetAi) {
        if (idxAi >= 0) ai[idxAi] = video
        else ai.push(video)
        await writeAiVideosRaw(ai)
        return
      }

      if (idxReal >= 0) real[idxReal] = video
      else real.push(video)
      await writeVideosRaw(real)
    })
  },

  async saveVideos(list: VideoRecord[]): Promise<void> {
    return withLock("videos", async () => {
      const real: VideoRecord[] = []
      const ai: VideoRecord[] = []
      for (const v of list) {
        if (isAiVideoRecord(v)) ai.push(v)
        else real.push(v)
      }
      await writeVideosRaw(real)
      await writeAiVideosRaw(ai)
    })
  },

  async getUserSignals(userId: string): Promise<UserSignalsRecord | null> {
    return withLock("signals", async () => {
      const file = await readSignalsRaw()
      return file.users[userId] ?? null
    })
  },

  async saveUserSignals(userId: string, data: UserSignalsRecord): Promise<void> {
    return withLock("signals", async () => {
      const file = await readSignalsRaw()
      file.users[userId] = data
      await writeSignalsRaw(file)
    })
  },
}

// ─── Adapter selection (env: USE_DATABASE=true for future Supabase) ──────────

function getAdapter(): DataAdapter {
  if (process.env.USE_DATABASE === "true") {
    // Future: return new SupabaseAdapter()
    throw new Error("Database adapter not yet implemented. Set USE_DATABASE=false or unset.")
  }
  return jsonAdapter
}

const adapter = getAdapter()

// ─── Public API ────────────────────────────────────────────────────────────

/** Get all uploaded videos */
export async function getVideos(): Promise<VideoRecord[]> {
  return adapter.getVideos()
}

/** Save or update a video (upsert) */
export async function saveVideo(video: VideoRecord): Promise<void> {
  return adapter.saveVideo(video)
}

/** Replace all videos (bulk) */
export async function saveVideos(list: VideoRecord[]): Promise<void> {
  return adapter.saveVideos(list)
}

/** Get user signals for FYP */
export async function getUserSignals(userId: string): Promise<UserSignalsRecord | null> {
  return adapter.getUserSignals(userId)
}

/** Save user signals */
export async function saveUserSignals(userId: string, data: UserSignalsRecord): Promise<void> {
  return adapter.saveUserSignals(userId, data)
}

/** Get all user signals (for analytics aggregation). JSON adapter reads file; future DB would query all rows. */
export async function getAllUserSignals(): Promise<Record<string, UserSignalsRecord>> {
  return withLock("signals", async () => {
    const file = await readSignalsRaw()
    return file.users ?? {}
  })
}

// ─── Wallet & Transaction (Star Coin economy) ─────────────────────────────────
/** Hold window before creator locked funds become available in earning */
export const CREATOR_HOLD_MS = 7 * 24 * 60 * 60 * 1000

/** Get user IDs that have wallets. Future: SELECT id FROM users */
export async function getUsers(): Promise<string[]> {
  const store = await getWalletStore()
  const wallets = await store.getWallets()
  return wallets.map((w) => w.userId)
}

/** Get all wallets (for admin). Future: SELECT * FROM wallets */
export async function getWallets(): Promise<WalletRecord[]> {
  const store = await getWalletStore()
  return store.getWallets()
}

/** Get wallet for user. Creates empty wallet if not exists. */
export async function getWallet(userId: string): Promise<WalletRecord> {
  const store = await getWalletStore()
  return store.getWallet(userId)
}

/** Update wallet (atomic). Caller must ensure balance consistency. */
export async function updateWallet(
  userId: string,
  updates: Partial<Omit<WalletRecord, "userId">>,
): Promise<WalletRecord> {
  const store = await getWalletStore()
  return store.updateWallet(userId, updates)
}

/** Atomically load + validate + mutate one wallet inside the active wallet store. */
export async function mutateWalletAtomic(
  userId: string,
  mutator: (current: WalletRecord) => WalletRecord,
): Promise<WalletRecord> {
  const store = await getWalletStore()
  return store.mutateWalletAtomic(userId, mutator)
}

/** Update multiple wallets atomically (for transfers). */
export async function updateWalletsBatch(
  updates: Array<{ userId: string; updates: Partial<Omit<WalletRecord, "userId">> }>,
): Promise<void> {
  const store = await getWalletStore()
  await store.updateWalletsBatch(updates)
}

/** Create transaction record */
export async function createTransaction(data: Omit<TransactionRecord, "id">): Promise<TransactionRecord> {
  const store = await getWalletStore()
  const res = await store.executeTransaction({ ops: [], transactions: [data] })
  return res.transactions[0] as TransactionRecord
}

/** Execute wallet ops + transaction records atomically. */
export async function executeAtomicWalletTransaction(
  ops: WalletOp[],
  transactions: Array<Omit<TransactionRecord, "id">>,
): Promise<void> {
  const store = await getWalletStore()
  await store.executeTransaction({ ops, transactions })
}

/** Get transactions for user (as sender or receiver) */
export async function getTransactions(
  userId: string,
  options?: { limit?: number; offset?: number },
): Promise<TransactionRecord[]> {
  const store = await getWalletStore()
  return store.getTransactions({
    userId,
    limit: options?.limit ?? 50,
    offset: options?.offset ?? 0,
  })
}

/** Get transactions for a video */
export async function getVideoTransactions(
  videoId: string,
  options?: { limit?: number },
): Promise<TransactionRecord[]> {
  const store = await getWalletStore()
  return store.getTransactions({ videoId, limit: options?.limit ?? 50, offset: 0 })
}

/** Get all transactions where user is the receiver (for earnings) */
export async function getTransactionsToUser(toUserId: string): Promise<TransactionRecord[]> {
  const store = await getWalletStore()
  return store.getTransactions({ toUserId })
}

/** Count reward_ad transactions for user today (for daily limit) */
export async function countRewardAdsToday(userId: string): Promise<number> {
  const store = await getWalletStore()
  return store.countRewardAdsToday(userId)
}

/**
 * Move eligible creator funds from locked → earning after CREATOR_HOLD_MS.
 * Delegated to active wallet store.
 */
export async function releaseLockedFunds(options?: {
  userId?: string
}): Promise<ReleaseLockedFundsResult> {
  const store = await getWalletStore()
  return store.releaseLockedFunds(options)
}
