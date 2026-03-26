import LivePageClient from "@/components/live/LivePageClient"
import LiveChatPanel from "@/components/talent/LiveChatPanel"
import LiveBattlesNow from "@/components/arena/LiveBattlesNow"

export const metadata = {
  title: "Live — TalentStar",
  description: "Watch live talent performances.",
}

export default function LivePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">
            Interactive performances
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Live Talent
          </h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Live badge • Viewer count • Join live • Chat + gifts • Local sports mode with scoreboard + match clock
          </p>
        </div>
      </div>

      <LiveBattlesNow />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
        <LivePageClient />
        <div className="hidden xl:block">
          <LiveChatPanel />
        </div>
      </div>

      <div className="xl:hidden">
        <LiveChatPanel />
      </div>
    </div>
  )
}
