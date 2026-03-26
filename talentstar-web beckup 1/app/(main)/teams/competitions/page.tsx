import Link from "next/link"
import TournamentsHubClient from "@/components/team/TournamentsHubClient"

export const metadata = {
  title: "Team competitions — TalentStar",
  description: "Single-elimination brackets, winner progression, and team performance.",
}

export default function TeamCompetitionsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Competitive ecosystem</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Team competitions</h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Build brackets from your TalentStar teams, record winners, and track W/L plus live match support
            on each team profile.
          </p>
        </div>
        <Link
          href="/teams"
          className="rounded-2xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white/90 transition hover:bg-white/5 ts-focus-ring"
        >
          ← All teams
        </Link>
      </div>

      <TournamentsHubClient />
    </div>
  )
}
