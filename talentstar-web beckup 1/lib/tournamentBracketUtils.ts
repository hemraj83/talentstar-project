import type { BracketMatch, BracketSide, TeamTournament } from "@/lib/tournamentTypes"

export function matchMap(t: TeamTournament): Map<string, BracketMatch> {
  return new Map(t.matches.map((m) => [m.id, m]))
}

export function resolveSide(
  side: BracketSide | null,
  all: Map<string, BracketMatch>,
): string | null {
  if (!side) return null
  if (side.type === "team") return side.teamId
  const m = all.get(side.matchId)
  return m?.winnerTeamId ?? null
}
