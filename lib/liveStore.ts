/**
 * Live session store.
 */

import path from "path"
import type { StreamCategory } from "@/lib/types"
import { liveStreams as seedLiveStreams } from "@/data/videos"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { invalidateLiveListCache } from "@/lib/liveListCache"

const DATA_DIR = path.join(process.cwd(), "data")
const SESSIONS_JSON = path.join(DATA_DIR, "live-sessions.json")

/** Local sports broadcast: team vs team score + match clock (manual controls). */
export type SportsMatchState = {
  homeTeamName: string
  awayTeamName: string
  homeScore: number
  awayScore: number
  /** Star coins tipped to home side this match (revenue split to broadcaster; totals tracked here). */
  homeSupportCoins: number
  awaySupportCoins: number
  /** Optional TalentStar team ids — tips roll into team performance analytics. */
  homeTeamId?: string | null
  awayTeamId?: string | null
  /** Accumulated time when clock is paused */
  timerElapsedMs: number
  /** When set, clock is running from this ISO timestamp */
  timerRunningSinceIso: string | null
}

export type LiveSession = {
  id: string
  creatorId: string
  title: string
  category: StreamCategory
  viewers: string[]
  viewerCount: number
  isLive: boolean
  startedAt: string
  /** Browser anon id of whoever started the stream — can operate sports controls + moderate chat */
  broadcasterUserId?: string | null
  /** Extra moderators (anon user ids) — can pin/delete chat */
  moderatorUserIds?: string[]
  sportsMatch?: SportsMatchState | null
}

type Store = { version: number; sessions: LiveSession[] }

const DEFAULT_STORE: Store = { version: 1, sessions: [] }

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(SESSIONS_JSON, DEFAULT_STORE)
  return parsed?.version === 1 && Array.isArray(parsed.sessions) ? parsed : DEFAULT_STORE
}

async function save(store: Store): Promise<void> {
  await safeWrite(SESSIONS_JSON, store)
  invalidateLiveListCache()
}

function makeId(): string {
  return `live_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

/** Backward compat for sessions saved before team support fields. */
export function normalizeSportsMatch(m: SportsMatchState): SportsMatchState {
  return {
    ...m,
    homeSupportCoins: m.homeSupportCoins ?? 0,
    awaySupportCoins: m.awaySupportCoins ?? 0,
    homeTeamId: m.homeTeamId ?? null,
    awayTeamId: m.awayTeamId ?? null,
  }
}

export function defaultSportsMatch(
  homeTeamName = "Home",
  awayTeamName = "Away",
  opts?: { homeTeamId?: string | null; awayTeamId?: string | null },
): SportsMatchState {
  return {
    homeTeamName: homeTeamName.slice(0, 80),
    awayTeamName: awayTeamName.slice(0, 80),
    homeScore: 0,
    awayScore: 0,
    homeSupportCoins: 0,
    awaySupportCoins: 0,
    homeTeamId: opts?.homeTeamId?.trim() || null,
    awayTeamId: opts?.awayTeamId?.trim() || null,
    timerElapsedMs: 0,
    timerRunningSinceIso: null,
  }
}

export async function createSession(
  creatorId: string,
  title: string,
  category: StreamCategory,
  options?: {
    broadcasterUserId?: string | null
    moderatorUserIds?: string[]
    sports?: {
      homeTeamName: string
      awayTeamName: string
      homeTeamId?: string | null
      awayTeamId?: string | null
    } | null
  },
): Promise<LiveSession> {
  const store = await load()
  const existing = store.sessions.find((s) => s.creatorId === creatorId && s.isLive)
  if (existing) throw new Error("Creator already has active live session")

  const sports = options?.sports
  const mods = (options?.moderatorUserIds ?? [])
    .map((id) => String(id).trim())
    .filter((id) => id.length > 0)
    .slice(0, 20)

  const session: LiveSession = {
    id: makeId(),
    creatorId,
    title,
    category,
    viewers: [],
    viewerCount: 0,
    isLive: true,
    startedAt: new Date().toISOString(),
    broadcasterUserId: options?.broadcasterUserId?.trim() || null,
    moderatorUserIds: mods.length ? [...new Set(mods)] : undefined,
    sportsMatch: sports
      ? defaultSportsMatch(sports.homeTeamName, sports.awayTeamName, {
          homeTeamId: sports.homeTeamId,
          awayTeamId: sports.awayTeamId,
        })
      : null,
  }
  store.sessions.push(session)
  await save(store)
  return session
}

function elapsedMsNow(m: SportsMatchState): number {
  let total = Math.max(0, m.timerElapsedMs)
  if (m.timerRunningSinceIso) {
    const runStart = new Date(m.timerRunningSinceIso).getTime()
    total += Math.max(0, Date.now() - runStart)
  }
  return total
}

export type SportsPatchAction =
  | { type: "setTeams"; homeTeamName: string; awayTeamName: string }
  | { type: "setScores"; homeScore: number; awayScore: number }
  | { type: "incHome"; delta?: number }
  | { type: "incAway"; delta?: number }
  | { type: "timerStart" }
  | { type: "timerPause" }
  | { type: "timerReset" }

export async function patchSportsMatch(
  liveId: string,
  actorUserId: string,
  action: SportsPatchAction,
): Promise<{ ok: true; session: LiveSession } | { ok: false; error: string }> {
  const uid = actorUserId.trim()
  if (!uid) return { ok: false, error: "userId is required" }

  const store = await load()
  const s = store.sessions.find((x) => x.id === liveId && x.isLive)
  if (!s) return { ok: false, error: "Live session not found" }
  if (!s.sportsMatch) return { ok: false, error: "Sports match not enabled for this stream" }
  if (!s.broadcasterUserId || s.broadcasterUserId !== uid) {
    return { ok: false, error: "Not authorized to update scoreboard" }
  }

  const m = normalizeSportsMatch({ ...s.sportsMatch })

  switch (action.type) {
    case "setTeams":
      m.homeTeamName = action.homeTeamName.trim().slice(0, 80) || "Home"
      m.awayTeamName = action.awayTeamName.trim().slice(0, 80) || "Away"
      break
    case "setScores":
      m.homeScore = Math.max(0, Math.floor(Number(action.homeScore)))
      m.awayScore = Math.max(0, Math.floor(Number(action.awayScore)))
      break
    case "incHome":
      m.homeScore = Math.max(0, m.homeScore + (action.delta ?? 1))
      break
    case "incAway":
      m.awayScore = Math.max(0, m.awayScore + (action.delta ?? 1))
      break
    case "timerStart":
      if (!m.timerRunningSinceIso) {
        m.timerRunningSinceIso = new Date().toISOString()
      }
      break
    case "timerPause": {
      const elapsed = elapsedMsNow(m)
      m.timerElapsedMs = elapsed
      m.timerRunningSinceIso = null
      break
    }
    case "timerReset":
      m.timerElapsedMs = 0
      m.timerRunningSinceIso = null
      break
  }

  s.sportsMatch = m
  await save(store)
  return { ok: true, session: s }
}

/**
 * Add tipped coins to a side (after wallet debit + revenue split in API).
 */
export async function addTeamSupportCoins(
  liveId: string,
  side: "home" | "away",
  coins: number,
): Promise<{ ok: true; session: LiveSession } | { ok: false; error: string }> {
  if (coins <= 0) return { ok: false, error: "Invalid amount" }
  const store = await load()
  const s = store.sessions.find((x) => x.id === liveId && x.isLive)
  if (!s) return { ok: false, error: "Live session not found" }
  if (!s.sportsMatch) return { ok: false, error: "Sports match not enabled" }
  const m = normalizeSportsMatch({ ...s.sportsMatch })
  if (side === "home") m.homeSupportCoins += coins
  else m.awaySupportCoins += coins
  s.sportsMatch = m
  await save(store)
  return { ok: true, session: s }
}

export async function endSession(liveId: string): Promise<LiveSession | null> {
  const store = await load()
  const s = store.sessions.find((x) => x.id === liveId)
  if (!s) return null
  s.isLive = false
  await save(store)
  return s
}

/** Broadcaster or listed moderator may end / control non-admin live actions. */
export function canUserControlLiveSession(session: LiveSession, userId: string): boolean {
  const uid = userId.trim()
  if (!uid) return false
  if (session.broadcasterUserId && session.broadcasterUserId === uid) return true
  if (session.moderatorUserIds?.includes(uid)) return true
  return false
}

/**
 * End live only if requester is broadcaster/moderator. Returns null if not found, or error if forbidden.
 */
export async function endSessionIfAuthorized(
  liveId: string,
  userId: string,
): Promise<{ ok: true; session: LiveSession } | { ok: false; error: string; status: number }> {
  const store = await load()
  const s = store.sessions.find((x) => x.id === liveId)
  if (!s) return { ok: false, error: "Live session not found", status: 404 }
  if (!canUserControlLiveSession(s, userId)) {
    return { ok: false, error: "Not authorized to end this stream", status: 403 }
  }
  s.isLive = false
  await save(store)
  return { ok: true, session: s }
}

function withNormalizedSports(s: LiveSession): LiveSession {
  const base = { ...s, moderatorUserIds: s.moderatorUserIds ?? [] }
  if (!base.sportsMatch) return base
  return { ...base, sportsMatch: normalizeSportsMatch(base.sportsMatch) }
}

function sessionFromSeed(id: string): LiveSession | null {
  const seed = seedLiveStreams.find((l) => l.id === id)
  if (!seed) return null
  return {
    id: seed.id,
    creatorId: seed.creatorId,
    title: seed.title,
    category: seed.category,
    viewers: [],
    viewerCount: seed.viewers,
    isLive: seed.isLive,
    startedAt: seed.startedAtISO,
    broadcasterUserId: null,
    moderatorUserIds: [],
    sportsMatch: null,
  }
}

export async function getSession(liveId: string): Promise<LiveSession | null> {
  const store = await load()
  const s = store.sessions.find((x) => x.id === liveId) ?? null
  if (s) return withNormalizedSports(s)
  return sessionFromSeed(liveId)
}

export async function listActiveSessions(): Promise<LiveSession[]> {
  const store = await load()
  return store.sessions.filter((s) => s.isLive).map(withNormalizedSports)
}

export async function addViewer(liveId: string, userId: string): Promise<boolean> {
  const store = await load()
  const s = store.sessions.find((x) => x.id === liveId && x.isLive)
  if (!s) return false
  if (s.viewers.includes(userId)) return true
  s.viewers.push(userId)
  s.viewers = [...new Set(s.viewers)]
  s.viewerCount = s.viewers.length
  await save(store)
  return true
}

export async function removeViewer(liveId: string, userId: string): Promise<boolean> {
  const store = await load()
  const s = store.sessions.find((x) => x.id === liveId)
  if (!s) return false
  s.viewers = s.viewers.filter((id) => id !== userId)
  s.viewerCount = s.viewers.length
  await save(store)
  return true
}
