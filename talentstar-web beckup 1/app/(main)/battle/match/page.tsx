import { Suspense } from "react"
import MatchmakingLoader from "@/components/battle/MatchmakingLoader"

export const metadata = {
  title: "Matchmaking — Battle Arena",
  description: "Finding your opponent…",
}

function MatchFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-sm text-white/45">
      Loading matchmaking…
    </div>
  )
}

export default function BattleMatchPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <Suspense fallback={<MatchFallback />}>
        <MatchmakingLoader />
      </Suspense>
    </div>
  )
}
