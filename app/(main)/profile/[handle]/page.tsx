import Link from "next/link"
import { notFound } from "next/navigation"
import { creators, videos } from "@/data/videos"
import CreatorHeader from "@/components/talent/CreatorHeader"
import VideoFeed from "@/components/talent/VideoFeed"
import { formatCount } from "@/lib/format"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ handle: string }>
}) {
  const { handle } = await params
  const creator = creators.find((c) => c.handle === handle)
  if (!creator) notFound()

  const seedVideos = videos.filter((v) => v.creatorId === creator.id)

  const uploadedVideos =
    creator.id === "upload"
      ? (await getUploads()).map((u) => uploadedToTalentVideo(u))
      : []

  const creatorVideos = await applyEngagementToVideos([...seedVideos, ...uploadedVideos])
  const totals = creatorVideos.reduce(
    (acc, v) => {
      acc.views += v.stats.views
      acc.likes += v.stats.likes
      return acc
    },
    { views: 0, likes: 0 },
  )

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Link
          href={`/creator/${creator.id}`}
          className="text-sm font-semibold text-[var(--ts-primary)] hover:underline"
        >
          View full profile →
        </Link>
      </div>
      <CreatorHeader creator={creator} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Stat label="Total views" value={formatCount(totals.views)} />
        <Stat label="Total likes" value={formatCount(totals.likes)} />
      </div>

      <div>
        <div className="mb-3">
          <div className="text-lg font-semibold">Uploads</div>
          <div className="text-sm text-[var(--ts-text-2)]">
            Latest talent videos from @{creator.handle}
          </div>
        </div>
        <VideoFeed
          videos={creatorVideos.sort((a, b) => b.createdAtISO.localeCompare(a.createdAtISO))}
        />
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="ts-card rounded-3xl p-5">
      <div className="text-xs font-semibold text-white/70">{label}</div>
      <div className="mt-2 text-2xl font-extrabold tracking-tight">{value}</div>
    </div>
  )
}

