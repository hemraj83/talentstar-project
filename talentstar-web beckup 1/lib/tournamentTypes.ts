/** Client-safe types for team tournaments (no server/fs imports). */

export type BracketSide =
  | { type: "team"; teamId: string }
  | { type: "winnerOf"; matchId: string }

export type BracketMatch = {
  id: string
  round: number
  slot: number
  teamA: BracketSide | null
  teamB: BracketSide | null
  winnerTeamId: string | null
}

export type TeamTournament = {
  id: string
  name: string
  description: string
  createdAtISO: string
  createdByUserId: string
  teamIds: string[]
  matches: BracketMatch[]
  championTeamId: string | null
  status: "open" | "completed"
}
