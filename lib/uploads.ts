import type { ContentType, TalentVideo } from "@/lib/types"
import { normalizeSecondaryTags } from "@/lib/videoTags"
import { toCategorySlug } from "@/lib/parseCategory"
import { videos } from "@/data/videos"
import { getVideos, saveVideos, type VideoRecord } from "@/lib/db"

export type UploadedVideo = VideoRecord

export async function getUploads(): Promise<UploadedVideo[]> {
  return getVideos()
}

export async function saveUploads(list: UploadedVideo[]): Promise<void> {
  return saveVideos(list)
}

/** Map DB record to TalentVideo.contentType (solo | group | ai). */
function toTalentContentType(u: UploadedVideo): ContentType {
  if (u.contentOrigin === "ai_generated") return "ai"
  if (u.contentType === "group") return "group"
  return "solo"
}

/** Map uploaded video to TalentVideo shape for cards and player */
export function uploadedToTalentVideo(u: UploadedVideo): TalentVideo {
  const category = toCategorySlug(u.category)
  const secondaryTags = normalizeSecondaryTags(category, u.secondaryTags)
  const contentType = toTalentContentType(u)
  const videoUrl =
    typeof u.videoUrl === "string" && u.videoUrl.trim().length > 0
      ? u.videoUrl.trim()
      : "/videos/singer.mp4"

  return {
    id: u.id,
    uid: u.uid ?? u.creatorId,
    username: u.username,
    userProfilePic: u.userProfilePic,
    title: u.title,
    description: u.description,
    category,
    secondaryTags: secondaryTags.length ? secondaryTags : undefined,
    creatorId: u.creatorId ?? "upload",
    thumbnailUrl: u.thumbnailUrl?.trim() ?? "",
    videoUrl,
    durationSeconds:
      typeof u.durationSeconds === "number" && Number.isFinite(u.durationSeconds)
        ? Math.max(0, Math.floor(u.durationSeconds))
        : 0,
    createdAtISO: u.createdAt,
    contentType,
    stats: {
      views: u.views ?? 0,
      likes: u.likesCount ?? 0,
      comments: u.commentsCount ?? 0,
      shares: u.sharesCount ?? 0,
      watchTimeSeconds: 0,
    },
    isLocked: u.isLocked ?? false,
    unlockPrice: u.unlockPrice,
  }
}

/** Get video by id from uploads first, then seed videos */
export async function getVideoByIdOrUpload(id: string): Promise<TalentVideo | null> {
  const uploads = await getUploads()
  const uploaded = uploads.find((u) => u.id === id)
  if (uploaded) return uploadedToTalentVideo(uploaded)
  return videos.find((v) => v.id === id) ?? null
}
