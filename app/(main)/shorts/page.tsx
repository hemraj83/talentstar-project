import ShortsPlayer from "@/components/ShortsPlayer"
import type { ShortVideo } from "@/components/ShortVideoCard"
import { creators, videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"

export default async function Shorts() {
  const uploads = await getUploads()
  const uploadedTalent = uploads.map(uploadedToTalentVideo)
  const mergedAll = await applyEngagementToVideos([...uploadedTalent, ...videos])

  const items: ShortVideo[] = mergedAll
    .filter((v) => v.durationSeconds > 0 && v.durationSeconds <= 60)
    .map((v) => {
      const creator =
        v.creatorId === "upload"
          ? { handle: "you" }
          : creators.find((c) => c.id === v.creatorId)

      return {
        id: v.id,
        videoUrl: v.videoUrl,
        user: { handle: creator?.handle ?? "creator" },
        creatorId: v.creatorId === "upload" ? undefined : v.creatorId,
        likes: v.stats.likes,
        comments: v.stats.comments,
        caption: v.title,
        music: "♪ Original audio",
        category: v.category,
        durationSeconds: v.durationSeconds,
        contentType: v.contentType,
      }
    })

  return (
    <ShortsPlayer initialItems={items} />
  )
}