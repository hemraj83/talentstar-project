import type { ContentType, TalentCategory, TalentVideo } from "@/lib/types"

function normalizeContentType(ct: unknown): ContentType {
  if (ct === "ai") return "ai"
  if (ct === "group") return "group"
  if (ct === "solo" || ct === "real") return "solo"
  return "solo"
}

/** Maps missing fields to safe defaults (TalentVideo uses `thumbnailUrl`, not `thumbnail`). */
export function normalizeTalentVideo(v: TalentVideo): TalentVideo {
  const category = (v.category ?? "unique") as TalentCategory
  return {
    ...v,
    id: v.id?.trim() || "unknown",
    title: (v.title?.trim() || "Untitled").slice(0, 500),
    thumbnailUrl: v.thumbnailUrl?.trim() ?? "",
    category,
    videoUrl: v.videoUrl?.trim() || "",
    description: v.description ?? "",
    creatorId: v.creatorId?.trim() || "upload",
    durationSeconds: Number.isFinite(v.durationSeconds) ? Math.max(0, v.durationSeconds) : 0,
    createdAtISO: v.createdAtISO || new Date().toISOString(),
    stats: {
      views: v.stats?.views ?? 0,
      likes: v.stats?.likes ?? 0,
      comments: v.stats?.comments ?? 0,
      shares: v.stats?.shares ?? 0,
      watchTimeSeconds: v.stats?.watchTimeSeconds ?? 0,
    },
    contentType: normalizeContentType(v.contentType),
  }
}

export function normalizeTalentVideos(list: TalentVideo[]): TalentVideo[] {
  return list.map(normalizeTalentVideo)
}
