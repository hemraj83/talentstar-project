import Link from "next/link"
import { notFound } from "next/navigation"
import { creators } from "@/data/videos"
import { categoryDisplayLabel } from "@/lib/categoryLabels"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { normalizeSecondaryTags } from "@/lib/videoTags"
import WatchPlayerClient from "@/components/video/WatchPlayerClient"
import VideoDescriptionExpand from "@/components/video/VideoDescriptionExpand"
import WatchPageSidebar from "@/components/video/WatchPageSidebar"
import { formatCount } from "@/lib/format"
import CommentSection from "@/components/talent/CommentSection"
import { getCommentsForVideo } from "@/lib/commentsEngagement"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { applyEngagementToVideo } from "@/lib/videoEngagement"
import { getUpNextRecommendations } from "@/lib/recommendation"
import { getSameCategorySuggestions } from "@/lib/videoPageSuggestions"
import LikeToggle from "@/components/talent/LikeToggle"
import ShareButton from "@/components/talent/ShareButton"
import SupportButton from "@/components/talent/SupportButton"
import TipButton from "@/components/talent/TipButton"
import DMButton from "@/components/talent/DMButton"
import ViewsCounter from "@/components/talent/ViewsCounter"
import FollowToggle from "@/components/talent/FollowToggle"

export default async function VideoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const baseVideo = await getVideoByIdOrUpload(id)
  if (!baseVideo) notFound()

  const [video, initialComments, upNext, enrichedCreators, sameCategory] = await Promise.all([
    applyEngagementToVideo(baseVideo),
    getCommentsForVideo(baseVideo.id, { sort: "newest", limit: 20, offset: 0 }),
    getUpNextRecommendations(id, baseVideo, null),
    enrichCreatorsWithSettings(creators),
    getSameCategorySuggestions(baseVideo.id, baseVideo.category, 12),
  ])

  const creator = video.creatorId === "upload"
    ? { id: "upload", handle: "you", displayName: "You" }
    : enrichedCreators.find((c) => c.id === video.creatorId)

  const secondaryTags = normalizeSecondaryTags(video.category, video.secondaryTags)

  const nextVideoId = upNext[0]?.id ?? null
  const categoryLabel = categoryDisplayLabel(video.category)

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-2 sm:px-5">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/"
              className="text-sm font-semibold text-white/70 transition hover:text-white ts-focus-ring"
            >
              ← Back
            </Link>
          </div>

          <div className="w-full overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
            <WatchPlayerClient
              src={video.videoUrl}
              poster={video.thumbnailUrl}
              videoId={video.id}
              category={video.category}
              isLocked={video.isLocked}
              unlockPrice={video.unlockPrice}
              nextVideoId={nextVideoId}
            />
          </div>

          <div className="mt-1">
            <h1 className="text-xl font-bold leading-snug text-white sm:text-2xl">{video.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/55">
              <ViewsCounter videoId={video.id} initialViews={video.stats.views} />
              <span className="text-white/30">·</span>
              <span>{formatCount(video.stats.comments)} comments</span>
            </div>
          </div>

          <div className="ts-card rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/5 ring-1 ring-white/10">
                  <span className="text-xs font-semibold text-white">
                    {(creator?.displayName ?? "TS")
                      .split(" ")
                      .slice(0, 2)
                      .map((s) => s[0])
                      .join("")}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={creator?.id ? `/creator/${creator.id}` : `/profile/${creator?.handle ?? "creator"}`}
                      className="text-sm font-semibold text-white hover:underline ts-focus-ring"
                    >
                      {creator?.displayName ?? "Creator"}
                    </Link>
                    <span className="text-xs text-[var(--ts-text-2)]">
                      @{creator?.handle ?? "creator"}
                    </span>
                  </div>
                  <VideoDescriptionExpand text={video.description} />
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-white/70">
                    {video.contentType === "ai" ? (
                      <span className="rounded-full bg-violet-600/90 px-2.5 py-1 font-bold uppercase tracking-wide text-white ring-1 ring-violet-300/35">
                        AI Generated
                      </span>
                    ) : null}
                    <span className="rounded-full bg-white/10 px-2.5 py-1 font-semibold text-white">
                      {categoryLabel}
                    </span>
                    {secondaryTags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-white/5 px-2.5 py-1 text-white/85 ring-1 ring-white/10"
                      >
                        {t}
                      </span>
                    ))}
                    <span className="h-1 w-1 rounded-full bg-white/20" />
                    <LikeToggle
                      videoId={video.id}
                      initialLikes={video.stats.likes}
                      category={video.category}
                    />
                    <span className="h-1 w-1 rounded-full bg-white/20" />
                    <SupportButton
                      videoId={video.id}
                      creatorId={video.creatorId}
                      disabled={creator?.id === "upload"}
                    />
                    <span className="h-1 w-1 rounded-full bg-white/20" />
                    <ShareButton videoId={video.id} initialShares={video.stats.shares} />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {creator && creator.id !== "upload" && (
                  <FollowToggle
                    creatorId={creator.id}
                    baseFollowers={"followers" in creator ? creator.followers : 0}
                    showButton
                    variant="subscribe"
                  />
                )}
                {creator && creator.id !== "upload" && (
                  <TipButton
                    toUserId={creator.id}
                    videoId={video.id}
                    creatorHandle={creator.handle}
                  />
                )}
                {creator && creator.id !== "upload" && (
                  <DMButton
                    toUserId={creator.id}
                    creatorHandle={creator.handle}
                  />
                )}
              </div>
            </div>
          </div>

          <CommentSection
            videoId={video.id}
            creatorId={video.creatorId}
            initialComments={initialComments}
          />
        </div>

        <aside className="min-w-0 lg:self-start">
          <WatchPageSidebar
            currentVideoId={video.id}
            upNext={upNext}
            related={sameCategory}
            categoryLabel={categoryLabel}
          />
        </aside>
      </div>
    </div>
  )
}
