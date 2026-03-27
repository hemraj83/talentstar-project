/**
 * Competition Arena — battle persistence (battleStore.json).
 */

import path from "path"
import type { TalentCategory } from "@/lib/types"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { invalidateBattleCache, setBattleActiveCache } from "@/lib/battleCache"
import { computeBattleScores, stubAiPerformanceScore } from "@/lib/battleScoring"
import { mergeSuspicion, recordRapidAction } from "@/lib/battleAntiCheat"
import { deductCoins } from "@/lib/wallet"
import { appendBattleEvent } from "@/lib/battleEventsStore"
import { recordBattleOutcome } from "@/lib/battleLeaderboardStore"
import {
  PRO_ENTRY_COINS,
  TOURNAMENT_ENTRY_COINS,
  VIP_ENTRY_COINS,
  BOOST_COINS,
  VOTE_PACK_COINS,
  QUICK_REWARD_COINS,
  GIFT_COINS,
} from "@/lib/battleConstants"
import {
  distributeProPool,
  distributeTournamentPool2,
  escrowBattleEntry,
  rewardQuickBattleWinner,
} from "@/lib/battleWallet"
import type {
  ArenaBattle,
  BattleMode,
  BattleParticipant,
  BattleParticipantMode,
  BattleStatus,
} from "@/lib/battleTypes"

const FILE = path.join(process.cwd(), "data", "battleStore.json")

export { PRO_ENTRY_COINS, TOURNAMENT_ENTRY_COINS, VIP_ENTRY_COINS, BOOST_COINS, VOTE_PACK_COINS, QUICK_REWARD_COINS } from "@/lib/battleConstants"

type QueueStore = {
  version: number
  byCategory: Record<string, string[]>
}

type RootStore = {
  version: number
  battles: ArenaBattle[]
  queue: QueueStore["byCategory"]
}

const DEFAULT: RootStore = { version: 1, battles: [], queue: {} }

async function load(): Promise<RootStore> {
  const p = await safeRead<RootStore>(FILE, DEFAULT)
  if (p?.version === 1 && Array.isArray(p.battles) && p.queue && typeof p.queue === "object") {
    return p
  }
  return { ...DEFAULT }
}

async function save(store: RootStore): Promise<void> {
  await safeWrite(FILE, store)
  invalidateBattleCache()
}

function makeId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

function defaultParticipant(
  userId: string,
  slot: "a" | "b",
  extra?: Partial<BattleParticipant>,
): BattleParticipant {
  return {
    userId,
    slot,
    coinsSupport: 0,
    giftsCount: 0,
    votes: 0,
    paidVoteCount: 0,
    aiPerformanceScore: stubAiPerformanceScore({}),
    boostMultiplier: 1,
    suspicionScore: 0,
    hasJoined: true,
    entryPaid: false,
    ...extra,
  }
}

function refreshScores(b: ArenaBattle): ArenaBattle {
  const a = b.participants.find((p) => p.slot === "a")
  const b_ = b.participants.find((p) => p.slot === "b")
  if (!a || !b_) return b
  return { ...b, scores: computeBattleScores(a, b_) }
}

export async function getBattle(battleId: string): Promise<ArenaBattle | null> {
  const store = await load()
  return store.battles.find((x) => x.battleId === battleId) ?? null
}

export async function listActiveBattles(): Promise<ArenaBattle[]> {
  const store = await load()
  return store.battles.filter((b) =>
    ["matchmaking", "invited", "countdown", "live"].includes(b.status),
  )
}

export async function createQuickBattlePair(
  userA: string,
  userB: string,
  category: TalentCategory,
): Promise<ArenaBattle> {
  if (userA === userB) throw new Error("Cannot battle yourself")
  const durationMs =
    60_000 + Math.floor(Math.random() * (180_000 - 60_000))
  const store = await load()
  const battle: ArenaBattle = refreshScores({
    battleId: makeId("battle"),
    mode: "quick",
    participantMode: "solo",
    category,
    status: "countdown",
    participants: [
      defaultParticipant(userA, "a", { aiPerformanceScore: stubAiPerformanceScore({ engagement: 0.6 }) }),
      defaultParticipant(userB, "b", { aiPerformanceScore: stubAiPerformanceScore({ engagement: 0.55 }) }),
    ],
    scores: { sideA: 0, sideB: 0 },
    durationMs,
    entryFeeCoins: 0,
    poolCoins: 0,
    isPublic: true,
    vipViewerIds: [],
    boostSpendByUser: {},
    highlightedSupporterIds: [],
    audienceCount: 0,
    createdAtISO: new Date().toISOString(),
    countdownEndsAtISO: new Date(Date.now() + 5000).toISOString(),
    psychology: {},
  })
  store.battles.push(battle)
  await save(store)
  await appendBattleEvent(battle.battleId, "created", { mode: "quick" })
  return battle
}

/** Enqueue for quick match; returns paired battle or null. */
export async function enqueueQuickMatch(
  userId: string,
  category: TalentCategory,
): Promise<ArenaBattle | null> {
  const store = await load()
  const key = category
  const q = [...(store.queue[key] ?? [])].filter((id) => id !== userId)
  if (q.length === 0) {
    store.queue[key] = [...q, userId]
    await save(store)
    return null
  }
  const opponent = q.shift()!
  store.queue[key] = q
  await save(store)
  if (opponent === userId) return null
  return createQuickBattlePair(userId, opponent, category)
}

export async function createProBattle(input: {
  userA: string
  userB: string
  category: TalentCategory
  isPublic: boolean
  rulesText?: string
}): Promise<ArenaBattle> {
  if (input.userA === input.userB) throw new Error("Cannot battle yourself")
  const store = await load()
  const battle: ArenaBattle = refreshScores({
    battleId: makeId("battle"),
    mode: "pro",
    participantMode: "solo",
    category: input.category,
    status: "invited",
    participants: [
      defaultParticipant(input.userA, "a"),
      defaultParticipant(input.userB, "b"),
    ],
    scores: { sideA: 0, sideB: 0 },
    durationMs: 15 * 60 * 1000,
    entryFeeCoins: PRO_ENTRY_COINS,
    poolCoins: 0,
    isPublic: input.isPublic,
    inviteeUserId: input.userB,
    rulesText: input.rulesText,
    vipViewerIds: [],
    boostSpendByUser: {},
    highlightedSupporterIds: [],
    audienceCount: 0,
    createdAtISO: new Date().toISOString(),
    psychology: {},
  })
  store.battles.push(battle)
  await save(store)
  await appendBattleEvent(battle.battleId, "created", { mode: "pro" })
  return battle
}

export async function createTournamentDuel(input: {
  userA: string
  userB: string
  category: TalentCategory
}): Promise<ArenaBattle> {
  if (input.userA === input.userB) throw new Error("Cannot battle yourself")
  const store = await load()
  const battle: ArenaBattle = refreshScores({
    battleId: makeId("battle"),
    mode: "tournament",
    participantMode: "solo",
    category: input.category,
    status: "invited",
    participants: [
      defaultParticipant(input.userA, "a"),
      defaultParticipant(input.userB, "b"),
    ],
    scores: { sideA: 0, sideB: 0 },
    durationMs: 60 * 60 * 1000,
    entryFeeCoins: TOURNAMENT_ENTRY_COINS,
    poolCoins: 0,
    isPublic: true,
    tournamentRound: "final",
    vipViewerIds: [],
    boostSpendByUser: {},
    highlightedSupporterIds: [],
    audienceCount: 0,
    createdAtISO: new Date().toISOString(),
    psychology: {},
  })
  store.battles.push(battle)
  await save(store)
  await appendBattleEvent(battle.battleId, "created", { mode: "tournament" })
  return battle
}

export async function payEntryAndStart(
  battleId: string,
  userId: string,
): Promise<{ ok: true; battle: ArenaBattle } | { ok: false; error: string }> {
  const store = await load()
  const b = store.battles.find((x) => x.battleId === battleId)
  if (!b) return { ok: false, error: "Battle not found" }
  if (b.status !== "invited" && b.status !== "draft") {
    return { ok: false, error: "Cannot pay entry now" }
  }
  const p = b.participants.find((x) => x.userId === userId)
  if (!p) return { ok: false, error: "Not a participant" }
  if (p.entryPaid) return { ok: false, error: "Already paid" }
  if (b.entryFeeCoins <= 0) return { ok: false, error: "No entry fee" }

  try {
    await escrowBattleEntry(userId, b.entryFeeCoins)
  } catch (e) {
    if (e instanceof Error && e.message === "INSUFFICIENT_BALANCE") {
      return { ok: false, error: "Not enough coins" }
    }
    throw e
  }

  p.entryPaid = true
  b.poolCoins += b.entryFeeCoins
  const allPaid = b.entryFeeCoins <= 0 || b.participants.every((x) => x.entryPaid)
  if (allPaid) {
    b.status = "countdown"
    b.countdownEndsAtISO = new Date(Date.now() + 5000).toISOString()
  }
  const nb = refreshScores({ ...b, participants: [...b.participants] })
  const idx = store.battles.findIndex((x) => x.battleId === battleId)
  store.battles[idx] = nb
  await save(store)
  await appendBattleEvent(battleId, "entry_paid", { userId })
  return { ok: true, battle: nb }
}

/** Transition countdown → live when time passed (called from API poll). */
export async function tickBattleLifecycle(battleId: string): Promise<ArenaBattle | null> {
  const store = await load()
  const idx = store.battles.findIndex((x) => x.battleId === battleId)
  if (idx < 0) return null
  let b = store.battles[idx]!
  const now = Date.now()

  if (b.status === "countdown" && b.countdownEndsAtISO) {
    if (now >= Date.parse(b.countdownEndsAtISO)) {
      b.status = "live"
      b.liveEndsAtISO = new Date(now + b.durationMs).toISOString()
    }
  }

  if (b.status === "live" && b.liveEndsAtISO && now >= Date.parse(b.liveEndsAtISO)) {
    b = (await finalizeBattleWinner(b)) ?? b
  }

  store.battles[idx] = b
  await save(store)
  return b
}

async function finalizeBattleWinner(b: ArenaBattle): Promise<ArenaBattle | null> {
  if (b.status === "ended") return b
  const scored = refreshScores(b)
  const a = scored.participants.find((p) => p.slot === "a")!
  const b_ = scored.participants.find((p) => p.slot === "b")!
  let winner = scored.scores.sideA >= scored.scores.sideB ? a.userId : b_.userId
  let loser = winner === a.userId ? b_.userId : a.userId
  if (scored.scores.sideA === scored.scores.sideB) {
    winner = a.userId
    loser = b_.userId
  }

  const ended: ArenaBattle = {
    ...scored,
    status: "ended",
    endedAtISO: new Date().toISOString(),
    winnerUserId: winner,
    loserUserId: loser,
  }

  if (ended.mode === "quick") {
    await rewardQuickBattleWinner(winner, QUICK_REWARD_COINS).catch(() => {})
    await recordBattleOutcome({
      winnerUserId: winner,
      loserUserId: loser,
      mode: "quick",
      pointsWinner: 10,
    })
  } else if (ended.mode === "pro" && ended.poolCoins > 0) {
    await distributeProPool(winner, ended.poolCoins).catch(() => {})
    await recordBattleOutcome({
      winnerUserId: winner,
      loserUserId: loser,
      mode: "pro",
      pointsWinner: 50,
    })
  } else if (ended.mode === "tournament" && ended.poolCoins > 0) {
    await distributeTournamentPool2(winner, loser, ended.poolCoins).catch(() => {})
    await recordBattleOutcome({
      winnerUserId: winner,
      loserUserId: loser,
      mode: "tournament",
      pointsWinner: 120,
      champion: true,
    })
  }

  await appendBattleEvent(ended.battleId, "ended", { winner, loser, mode: ended.mode })
  return ended
}

export async function applySupport(
  battleId: string,
  fromUserId: string,
  side: "a" | "b",
  coins: number,
): Promise<{ ok: true; battle: ArenaBattle } | { ok: false; error: string }> {
  if (coins <= 0) return { ok: false, error: "Invalid amount" }
  const { suspicionDelta } = recordRapidAction(fromUserId)
  const store = await load()
  const idx = store.battles.findIndex((x) => x.battleId === battleId)
  if (idx < 0) return { ok: false, error: "Not found" }
  let b = store.battles[idx]!
  if (b.status !== "live") return { ok: false, error: "Battle not live" }
  const p = b.participants.find((x) => x.slot === side)
  if (!p) return { ok: false, error: "Invalid side" }

  try {
    await deductCoins(fromUserId, coins)
  } catch (e) {
    if (e instanceof Error && e.message === "INSUFFICIENT_BALANCE") {
      return { ok: false, error: "Not enough coins" }
    }
    throw e
  }

  p.coinsSupport += coins
  p.suspicionScore = mergeSuspicion(p.suspicionScore, suspicionDelta)
  b.audienceCount += 1
  b = refreshScores({ ...b, participants: [...b.participants] })
  store.battles[idx] = b
  await save(store)
  await appendBattleEvent(battleId, "support", { fromUserId, side, coins })
  return { ok: true, battle: b }
}

export async function applyGiftBattle(
  battleId: string,
  fromUserId: string,
  side: "a" | "b",
  coins: number = GIFT_COINS,
): Promise<{ ok: true; battle: ArenaBattle } | { ok: false; error: string }> {
  if (coins <= 0) return { ok: false, error: "Invalid amount" }
  const { suspicionDelta } = recordRapidAction(fromUserId)
  const store = await load()
  const idx = store.battles.findIndex((x) => x.battleId === battleId)
  if (idx < 0) return { ok: false, error: "Not found" }
  let b = store.battles[idx]!
  if (b.status !== "live") return { ok: false, error: "Battle not live" }
  const p = b.participants.find((x) => x.slot === side)
  if (!p) return { ok: false, error: "Invalid side" }

  try {
    await deductCoins(fromUserId, coins)
  } catch (e) {
    if (e instanceof Error && e.message === "INSUFFICIENT_BALANCE") {
      return { ok: false, error: "Not enough coins" }
    }
    throw e
  }

  p.giftsCount += 1
  p.suspicionScore = mergeSuspicion(p.suspicionScore, suspicionDelta)
  b.audienceCount += 1
  b = refreshScores({ ...b, participants: [...b.participants] })
  store.battles[idx] = b
  await save(store)
  await appendBattleEvent(battleId, "gift", { fromUserId, side, coins })
  return { ok: true, battle: b }
}

export async function applyPaidVotes(
  battleId: string,
  voterUserId: string,
  side: "a" | "b",
  votePacks: number,
): Promise<{ ok: true; battle: ArenaBattle } | { ok: false; error: string }> {
  if (votePacks <= 0) return { ok: false, error: "Invalid" }
  const coins = votePacks * VOTE_PACK_COINS
  const store = await load()
  const idx = store.battles.findIndex((x) => x.battleId === battleId)
  if (idx < 0) return { ok: false, error: "Not found" }
  let b = store.battles[idx]!
  if (b.status !== "live") return { ok: false, error: "Battle not live" }
  const p = b.participants.find((x) => x.slot === side)
  if (!p) return { ok: false, error: "Invalid side" }
  if (voterUserId === p.userId) return { ok: false, error: "Cannot vote for yourself" }

  try {
    await deductCoins(voterUserId, coins)
  } catch {
    return { ok: false, error: "Not enough coins" }
  }

  p.paidVoteCount += votePacks
  p.votes += votePacks
  b = refreshScores({ ...b, participants: [...b.participants] })
  store.battles[idx] = b
  await save(store)
  return { ok: true, battle: b }
}

export async function applyBoost(
  battleId: string,
  userId: string,
  side: "a" | "b",
): Promise<{ ok: true; battle: ArenaBattle } | { ok: false; error: string }> {
  const store = await load()
  const idx = store.battles.findIndex((x) => x.battleId === battleId)
  if (idx < 0) return { ok: false, error: "Not found" }
  let b = store.battles[idx]!
  if (b.status !== "live") return { ok: false, error: "Battle not live" }
  const p = b.participants.find((x) => x.slot === side)
  if (!p || p.userId !== userId) return { ok: false, error: "Only competitor can boost own side" }

  try {
    await deductCoins(userId, BOOST_COINS)
  } catch {
    return { ok: false, error: "Not enough coins" }
  }

  p.boostMultiplier = Math.min(3, p.boostMultiplier + 0.15)
  b.boostSpendByUser[userId] = (b.boostSpendByUser[userId] ?? 0) + BOOST_COINS
  b = refreshScores({ ...b, participants: [...b.participants] })
  store.battles[idx] = b
  await save(store)
  return { ok: true, battle: b }
}

export async function purchaseVipView(
  battleId: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const store = await load()
  const idx = store.battles.findIndex((x) => x.battleId === battleId)
  if (idx < 0) return { ok: false, error: "Not found" }
  const b = store.battles[idx]!
  try {
    await deductCoins(userId, VIP_ENTRY_COINS)
  } catch {
    return { ok: false, error: "Not enough coins" }
  }
  if (!b.vipViewerIds.includes(userId)) b.vipViewerIds.push(userId)
  store.battles[idx] = { ...b }
  await save(store)
  return { ok: true }
}

export async function declareRematchDoubleOrNothing(
  prevBattleId: string,
  userId: string,
): Promise<ArenaBattle> {
  const prev = await getBattle(prevBattleId)
  if (!prev || prev.status !== "ended") throw new Error("Invalid previous battle")
  const cat = prev.category
  const a = prev.participants.find((p) => p.slot === "a")!
  const b = prev.participants.find((p) => p.slot === "b")!
  const nb = await createTournamentDuel({ userA: a.userId, userB: b.userId, category: cat })
  const store = await load()
  const battle = store.battles.find((x) => x.battleId === nb.battleId)
  if (battle) {
    battle.rematchOfBattleId = prevBattleId
    battle.doubleOrNothingActive = true
    await save(store)
  }
  return nb
}

/** Refresh active list cache (for API). */
export async function rebuildActiveBattleCache(): Promise<void> {
  const active = await listActiveBattles()
  setBattleActiveCache(active, 15_000)
}
