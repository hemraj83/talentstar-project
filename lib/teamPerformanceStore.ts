/**
 * Aggregate team stats: live match support + tournament W/L.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const FILE = path.join(process.cwd(), "data", "team-performance.json")

export type TeamPerformance = {
  totalLiveSupportCoins: number
  tournamentWins: number
  tournamentLosses: number
}

type Store = { version: number; teams: Record<string, TeamPerformance> }

const empty = (): TeamPerformance => ({
  totalLiveSupportCoins: 0,
  tournamentWins: 0,
  tournamentLosses: 0,
})

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(FILE, { version: 1, teams: {} })
  if (parsed?.version === 1 && parsed.teams && typeof parsed.teams === "object") return parsed
  return { version: 1, teams: {} }
}

async function save(store: Store): Promise<void> {
  await safeWrite(FILE, store)
}

export async function getTeamPerformance(teamId: string): Promise<TeamPerformance> {
  const store = await load()
  return store.teams[teamId] ? { ...store.teams[teamId] } : empty()
}

export async function addLiveSupportCoins(teamId: string, coins: number): Promise<TeamPerformance> {
  if (coins <= 0) return getTeamPerformance(teamId)
  const store = await load()
  const cur = store.teams[teamId] ?? empty()
  cur.totalLiveSupportCoins += coins
  store.teams[teamId] = cur
  await save(store)
  return { ...cur }
}

export async function recordTournamentWin(teamId: string): Promise<void> {
  const store = await load()
  const cur = store.teams[teamId] ?? empty()
  cur.tournamentWins += 1
  store.teams[teamId] = cur
  await save(store)
}

export async function recordTournamentLoss(teamId: string): Promise<void> {
  const store = await load()
  const cur = store.teams[teamId] ?? empty()
  cur.tournamentLosses += 1
  store.teams[teamId] = cur
  await save(store)
}
