import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"
import type { BattleLbRow } from "@/lib/battleTypes"

const FILE = path.join(process.cwd(), "data", "battleLeaderboard.json")

export type { BattleLbRow } from "@/lib/battleTypes"

type Store = { version: number; users: Record<string, BattleLbRow> }

function emptyRow(userId: string): BattleLbRow {
  return {
    userId,
    wins: 0,
    losses: 0,
    points: 0,
    championBadges: 0,
    aiWins: 0,
  }
}

async function load(): Promise<Store> {
  const p = await safeRead<Store>(FILE, { version: 1, users: {} })
  return p?.version === 1 && p.users && typeof p.users === "object" ? p : { version: 1, users: {} }
}

async function save(s: Store): Promise<void> {
  await safeWrite(FILE, s)
}

export async function recordBattleOutcome(input: {
  winnerUserId: string
  loserUserId: string
  mode: "quick" | "pro" | "tournament"
  pointsWinner?: number
  champion?: boolean
  aiBattle?: boolean
}): Promise<void> {
  const store = await load()
  const w = store.users[input.winnerUserId] ?? emptyRow(input.winnerUserId)
  const l = store.users[input.loserUserId] ?? emptyRow(input.loserUserId)
  w.wins += 1
  l.losses += 1
  const pts = input.pointsWinner ?? (input.mode === "quick" ? 10 : input.mode === "pro" ? 50 : 120)
  w.points += pts
  if (input.champion) w.championBadges += 1
  if (input.aiBattle) w.aiWins += 1
  store.users[input.winnerUserId] = w
  store.users[input.loserUserId] = l
  await save(store)
}

export async function getLeaderboardTop(limit = 50): Promise<BattleLbRow[]> {
  const store = await load()
  return Object.values(store.users)
    .sort((a, b) => b.points - a.points || b.wins - a.wins)
    .slice(0, limit)
}

export async function getUserLb(userId: string): Promise<BattleLbRow> {
  const store = await load()
  return store.users[userId] ? { ...store.users[userId] } : emptyRow(userId)
}
