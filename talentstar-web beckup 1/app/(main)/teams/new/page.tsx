import Link from "next/link"
import CreateTeamForm from "@/components/team/CreateTeamForm"

export default function NewTeamPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link href="/teams" className="text-sm text-cyan-400 hover:underline">
          ← All teams
        </Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Create a team</h1>
        <p className="mt-2 max-w-[60ch] text-sm text-[var(--ts-text-2)]">
          You will be assigned the <span className="font-semibold text-white">Leader</span> role.
          Invite managers and players from the team profile after creation.
        </p>
      </div>
      <CreateTeamForm />
    </div>
  )
}
