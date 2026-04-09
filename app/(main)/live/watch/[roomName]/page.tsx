import Link from "next/link"
import { notFound } from "next/navigation"
import LiveWatchClient from "@/components/live/LiveWatchClient"

const MAX_ROOM_NAME_LEN = 128

export async function generateMetadata({ params }: { params: Promise<{ roomName: string }> }) {
  const { roomName: raw } = await params
  const roomName = decodeURIComponent(raw).trim().slice(0, 48)
  return {
    title: roomName ? `Watch live — ${roomName} — TalentStar` : "Watch live — TalentStar",
    description: "Watch a live stream on TalentStar.",
  }
}

export default async function LiveWatchPage({ params }: { params: Promise<{ roomName: string }> }) {
  const { roomName: raw } = await params
  const roomName = decodeURIComponent(raw).trim()
  if (!roomName || roomName.length > MAX_ROOM_NAME_LEN) {
    notFound()
  }

  return (
    <div className="flex min-h-[min(72vh,calc(100svh-var(--ts-header-height)-4rem))] flex-col items-center justify-center px-4 py-12 sm:py-16">
      <div className="mb-6 text-center">
        <Link
          href="/live"
          className="text-xs font-semibold text-white/50 transition hover:text-white/80"
        >
          ← Back to Live
        </Link>
        <h1 className="mt-4 text-balance text-xl font-bold text-white sm:text-2xl">Watch live</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ts-text-2)]">
          You join as a viewer only — camera and mic stay off.
        </p>
      </div>
      <LiveWatchClient roomName={roomName} />
    </div>
  )
}
