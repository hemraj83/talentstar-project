import { notFound } from "next/navigation"
import Link from "next/link"
import { videos, liveStreams, getCreatorById } from "@/data/videos"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getFollowerDeltaCount } from "@/lib/followStore"
import { formatCount } from "@/lib/format"
import CreatorHeader from "@/components/talent/CreatorHeader"
import MediumVideoCard from "@/components/home/MediumVideoCard"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import type { TalentVideo } from "@/lib/types"

export default async function CreatorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const base = getCreatorById(id)
  if (!base) notFound()
  const [creator] = await enrichCreatorsWithSettings([base])

  const seedVideos = videos.filter((v) => v.creatorId === creator.id)
  const uploadedVideos =
    creator.id === "upload"
      ? (await getUploads()).map((u) => uploadedToTalentVideo(u))
      : []

  const [creatorVideos, followerDelta] = await Promise.all([
    applyEngagementToVideos([...seedVideos, ...uploadedVideos]),
    getFollowerDeltaCount(creator.id),
  ])

  const totals = creatorVideos.reduce(
    (acc, v) => {
      acc.views += v.stats.views
      acc.likes += v.stats.likes
      return acc
    },
    { views: 0, likes: 0 },
  )

  const followerCount = creator.followers + followerDelta
  const allVideos = creatorVideos.sort((a, b) =>
    b.createdAtISO.localeCompare(a.createdAtISO),
  )
  const shortVideos = allVideos.filter((v) => v.durationSeconds > 0 && v.durationSeconds <= 60)
  const longVideos = allVideos.filter((v) => v.durationSeconds > 60)
  const topVideos = [...allVideos].sort(
    (a, b) =>
      b.stats.likes + b.stats.views / 100 - (a.stats.likes + a.stats.views / 100),
  ).slice(0, 6)
  const creatorLiveStreams = liveStreams.filter((l) => l.creatorId === creator.id)

  return (
    <div className="space-y-8">
      <CreatorHeader creator={creator} />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Followers" value={formatCount(followerCount)} />
        <StatCard label="Videos" value={String(allVideos.length)} />
        <StatCard label="Likes" value={formatCount(totals.likes)} />
        <StatCard label="Views" value={formatCount(totals.views)} />
      </div>

      <CreatorTabs
        videos={longVideos}
        shortVideos={shortVideos}
        liveStreams={creatorLiveStreams}
        topVideos={topVideos}
      />
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="ts-card rounded-2xl p-4">
      <div className="text-xs font-semibold text-white/60">{label}</div>
      <div className="mt-1 text-xl font-bold text-white">{value}</div>
    </div>
  )
}

function CreatorTabs({
  videos,
  shortVideos,
  liveStreams,
  topVideos,
}: {
  videos: TalentVideo[]
  shortVideos: TalentVideo[]
  liveStreams: { id: string; title: string; thumbnailUrl: string; viewers: number }[]
  topVideos: TalentVideo[]
}) {
  return (
    <div className="space-y-6">
      {topVideos.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">Top Videos</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {topVideos.map((v) => (
              <MediumVideoCard key={v.id} video={v} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-4 text-lg font-semibold text-white">Videos</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {videos.map((v) => (
            <MediumVideoCard key={v.id} video={v} />
          ))}
        </div>
        {videos.length === 0 && (
          <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-8 text-center text-sm text-white/50">
            No videos yet
          </div>
        )}
      </section>

      {shortVideos.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">Shorts</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {shortVideos.map((v) => (
              <MediumVideoCard key={v.id} video={v} />
            ))}
          </div>
        </section>
      )}

      {liveStreams.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-semibold text-white">Live</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {liveStreams.map((live) => (
              <Link
                key={live.id}
                href="/live"
                className="group overflow-hidden rounded-2xl ts-card transition hover:translate-y-[-2px]"
              >
                <div className="relative aspect-video overflow-hidden bg-white/5">
                  <ImageWithFallback
                    src={live.thumbnailUrl}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover transition group-hover:scale-[1.03]"
                  />
                  <div className="absolute left-2 top-2 rounded bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    LIVE
                  </div>
                  <div className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-0.5 text-xs text-white">
                    {formatCount(live.viewers)} watching
                  </div>
                </div>
                <div className="p-3">
                  <div className="line-clamp-2 text-sm font-semibold text-white">
                    {live.title}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
