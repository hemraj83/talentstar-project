import TournamentBracket from "@/components/battle/TournamentBracket"

export const metadata = {
  title: "Tournament — Battle Arena",
  description: "Bracket, progression, and arena leaderboard.",
}

export default function BattleTournamentPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <TournamentBracket />
    </div>
  )
}
