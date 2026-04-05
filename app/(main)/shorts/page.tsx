import ShortsPlayer from "@/components/ShortsPlayer"
import type { ShortVideo } from "@/components/ShortVideoCard"
import { creators, videos as seedVideos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import type { TalentVideo } from "@/lib/types"
import { applyEngagementToVideos } from "@/lib/videoEngagement"

function isValidVideoSrc(url: string | undefined | null): boolean {
  const u = typeof url === "string" ? url.trim() : ""
  if (!u) return false
  if (u.startsWith("/")) return true
  try {
    const p = new URL(u)
    return p.protocol === "http:" || p.protocol === "https:" || p.protocol === "blob:"
  } catch {
    return false
  }
}

/** Keep unknown / short durations; only drop clips we know are > 60s. */
function isShortsEligibleDuration(v: TalentVideo): boolean {
  const d = v.durationSeconds
  if (d == null || typeof d !== "number" || !Number.isFinite(d)) return true
  if (d <= 0) return true
  return d <= 60
}

function mapTalentToShort(v: TalentVideo): ShortVideo | null {
  const url = typeof v.videoUrl === "string" ? v.videoUrl.trim() : ""
  if (!isValidVideoSrc(v.videoUrl)) return null

  const creator =
    v.creatorId === "upload"
      ? { handle: "you" }
      : creators.find((c) => c.id === v.creatorId)

  return {
    id: v.id,
    videoUrl: url,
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
}

function mapTalentToShortLoose(v: TalentVideo): ShortVideo | null {
  const url = typeof v.videoUrl === "string" ? v.videoUrl.trim() : ""
  if (!url) return null

  const creator =
    v.creatorId === "upload"
      ? { handle: "you" }
      : creators.find((c) => c.id === v.creatorId)

  return {
    id: v.id,
    videoUrl: url,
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
}

function mapList(list: TalentVideo[], mapper: (v: TalentVideo) => ShortVideo | null): ShortVideo[] {
  return list.map(mapper).filter((x): x is ShortVideo => x != null)
}

export default async function Shorts() {
  const uploads = await getUploads()
  const uploadedTalent = uploads.map(uploadedToTalentVideo)
  const mergedAll = await applyEngagementToVideos([...uploadedTalent, ...seedVideos])

  const durationFiltered = mergedAll.filter(isShortsEligibleDuration)
  let items = mapList(durationFiltered, mapTalentToShort)

  if (items.length === 0 && mergedAll.length > 0) {
    items = mapList(mergedAll.slice(0, 5), mapTalentToShort)
  }
  if (items.length === 0 && mergedAll.length > 0) {
    items = mapList(mergedAll, mapTalentToShort)
  }
  if (items.length === 0 && mergedAll.length > 0) {
    items = mapList(mergedAll, mapTalentToShortLoose)
  }

  return <ShortsPlayer initialItems={items} />
}
