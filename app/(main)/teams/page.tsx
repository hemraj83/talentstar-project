import Link from "next/link"
import TeamsDirectoryClient from "@/components/team/TeamsDirectoryClient"

export default function TeamsIndexPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Team Economy</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Teams</h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Create a team identity with roles (leader, manager, player), shared stats, and team
            followers—separate from individual creator follows.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/teams/competitions"
            className="rounded-2xl border border-violet-500/40 bg-violet-600/80 px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-violet-500 ts-focus-ring"
          >
            Competitions
          </Link>
          <Link
            href="/teams/new"
            className="rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg ts-focus-ring"
          >
            Create team
          </Link>
        </div>
      </div>

      <TeamsDirectoryClient />
    </div>
  )
}
