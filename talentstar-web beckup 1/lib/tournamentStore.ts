/**
 * Single-elimination team tournaments (TalentStar teams by id).
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { recordTournamentLoss, recordTournamentWin } from "@/lib/teamPerformanceStore"
import type { BracketMatch, BracketSide, TeamTournament } from "@/lib/tournamentTypes"
import { resolveSide } from "@/lib/tournamentBracketUtils"

export type { BracketMatch, BracketSide, TeamTournament } from "@/lib/tournamentTypes"
export { resolveSide } from "@/lib/tournamentBracketUtils"

const FILE = path.join(process.cwd(), "data", "team-tournaments.json")

type Store = { version: number; tournaments: TeamTournament[] }

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(FILE, { version: 1, tournaments: [] })
  if (parsed?.version === 1 && Array.isArray(parsed.tournaments)) return parsed
  return { version: 1, tournaments: [] }
}

async function save(store: Store): Promise<void> {
  await safeWrite(FILE, store)
}

function makeId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function localMatchMap(t: TeamTournament): Map<string, BracketMatch> {
  return new Map(t.matches.map((m) => [m.id, m]))
}

export function buildSingleEliminationMatches(teamIds: string[]): BracketMatch[] {
  const ids = teamIds.map((x) => String(x).trim()).filter(Boolean)
  if (ids.length < 2) throw new Error("Need at least 2 teams")

  let round = 0
  let current: BracketSide[] = ids.map((teamId) => ({ type: "team" as const, teamId }))
  const matches: BracketMatch[] = []
  let slotCounter = 0

  while (current.length > 1) {
    const next: BracketSide[] = []
    for (let i = 0; i < current.length; i += 2) {
      const a = current[i]
      const b = current[i + 1]
      if (!b) {
        next.push(a!)
        continue
      }
      const id = makeId("match")
      matches.push({
        id,
        round,
        slot: slotCounter++,
        teamA: a,
        teamB: b,
        winnerTeamId: null,
      })
      next.push({ type: "winnerOf", matchId: id })
    }
    current = next
    round++
  }

  return matches
}

export async function listTournaments(): Promise<TeamTournament[]> {
  const store = await load()
  return [...store.tournaments].sort(
    (a, b) => Date.parse(b.createdAtISO) - Date.parse(a.createdAtISO),
  )
}

export async function getTournament(id: string): Promise<TeamTournament | null> {
  const store = await load()
  return store.tournaments.find((t) => t.id === id) ?? null
}

export async function createTournament(input: {
  name: string
  description: string
  teamIds: string[]
  createdByUserId: string
}): Promise<TeamTournament> {
  const teamIds = input.teamIds.map((x) => String(x).trim()).filter(Boolean)
  if (teamIds.length < 2) throw new Error("Need at least 2 teams")

  const matches = buildSingleEliminationMatches(teamIds)
  const t: TeamTournament = {
    id: makeId("tournament"),
    name: input.name.trim().slice(0, 120) || "Tournament",
    description: input.description.trim().slice(0, 500),
    createdAtISO: new Date().toISOString(),
    createdByUserId: input.createdByUserId.trim().slice(0, 128),
    teamIds,
    matches,
    championTeamId: null,
    status: "open",
  }

  const store = await load()
  store.tournaments.push(t)
  await save(store)
  return t
}

export async function advanceMatchWinner(
  tournamentId: string,
  matchId: string,
  winnerTeamId: string,
  actorUserId: string,
): Promise<{ ok: true; tournament: TeamTournament } | { ok: false; error: string }> {
  const uid = actorUserId.trim()
  if (!uid) return { ok: false, error: "userId is required" }

  const store = await load()
  const t = store.tournaments.find((x) => x.id === tournamentId)
  if (!t) return { ok: false, error: "Tournament not found" }
  if (t.status === "completed") return { ok: false, error: "Tournament already completed" }
  if (t.createdByUserId !== uid) return { ok: false, error: "Only the organizer can advance matches" }

  const m = t.matches.find((x) => x.id === matchId)
  if (!m) return { ok: false, error: "Match not found" }
  if (m.winnerTeamId) return { ok: false, error: "Match already decided" }

  const all = localMatchMap(t)
  const a = resolveSide(m.teamA, all)
  const b = resolveSide(m.teamB, all)
  if (!a || !b) return { ok: false, error: "Both sides must be decided before picking a winner" }
  const w = winnerTeamId.trim()
  if (w !== a && w !== b) return { ok: false, error: "Winner must be one of the two teams in this match" }

  const loser = w === a ? b : a
  m.winnerTeamId = w

  await recordTournamentWin(w)
  await recordTournamentLoss(loser)

  const lastRound = Math.max(0, ...t.matches.map((x) => x.round))
  const lastRoundMatches = t.matches.filter((x) => x.round === lastRound)
  const isGrandFinal =
    lastRoundMatches.length === 1 && lastRoundMatches[0]!.id === m.id

  if (isGrandFinal) {
    t.championTeamId = w
    t.status = "completed"
  }

  await save(store)
  return { ok: true, tournament: t }
}
