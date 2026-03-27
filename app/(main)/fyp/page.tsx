import Link from "next/link"
import FYPPlayer from "@/components/FYPPlayer"
import LiveBattlesNow from "@/components/arena/LiveBattlesNow"
import { getFYPFeed } from "@/lib/fypEngine"

export default async function FYPPage() {
  const { videos } = await getFYPFeed(null, 0, 5)

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-black/80 px-4 py-3 backdrop-blur-xl">
        <h1 className="text-lg font-bold text-white">For You</h1>
        <Link
          href="/"
          className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10 ts-focus-ring"
        >
          Home
        </Link>
      </header>
      <main className="space-y-4 px-4 py-4">
        <LiveBattlesNow />
        <FYPPlayer initialVideos={videos} />
      </main>
    </div>
  )
}
