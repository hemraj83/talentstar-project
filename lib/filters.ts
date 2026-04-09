import type { TalentCategory, TalentVideo } from "@/lib/types"

export type ContentTypeFilter = "all" | "real" | "ai"
export type CategoryFilter = "all" | TalentCategory

export function filterByCategory<T extends TalentVideo>(
  videos: T[],
  category: CategoryFilter,
): T[] {
  if (!category || category === "all") return videos
  return videos.filter((v) => v.category === category)
}

/** Same as `filterByCategory` — kept for older imports (e.g. API routes). */
export const filterVideosByCategory = filterByCategory

export function filterByContentType<T extends TalentVideo>(
  videos: T[],
  type: ContentTypeFilter,
): T[] {
  if (type === "all") return videos
  if (type === "ai") return videos.filter((v) => v.contentType === "ai")
  if (type === "real") return videos.filter((v) => v.contentType !== "ai")
  return videos
}

/** Category first, then content type (real / AI). */
export function applyFilters(
  videos: TalentVideo[],
  category: CategoryFilter,
  contentType: ContentTypeFilter,
): TalentVideo[] {
  return filterByContentType(filterByCategory(videos, category), contentType)
}
