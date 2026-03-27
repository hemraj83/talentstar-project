import { notFound } from "next/navigation"
import Link from "next/link"
import { getSession } from "@/lib/liveStore"
import { creators } from "@/data/videos"
import LiveStreamClient from "@/components/live/LiveStreamClient"
import { FaArrowLeft } from "react-icons/fa"

export const metadata = {
  title: "Live — TalentStar",
  description: "Watch live talent performances.",
}

export default async function LiveStreamPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await getSession(id)
  if (!session) notFound()

  const creator = creators.find((c) => c.id === session.creatorId)

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
      <div className="flex items-center gap-4">
        <Link
          href="/live"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-white/5 hover:text-[var(--ts-text)]"
        >
          <FaArrowLeft />
          Back
        </Link>
      </div>

      <LiveStreamClient
        liveId={session.id}
        creatorId={session.creatorId}
        creatorHandle={creator?.handle ?? "creator"}
        creatorDisplayName={creator?.displayName ?? "Creator"}
        title={session.title}
        category={session.category}
        viewerCount={session.viewerCount}
        isLive={session.isLive}
        sportsMatch={session.sportsMatch ?? null}
        broadcasterUserId={session.broadcasterUserId ?? null}
        moderatorUserIds={session.moderatorUserIds ?? []}
      />
    </div>
  )
}
