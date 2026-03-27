import type { TalentVideo } from "@/lib/types"
import { filterByContentType, type ContentTypeFilter } from "@/lib/filters"

/** @deprecated Use ContentTypeFilter and filterByContentType from lib/filters */
export type OriginFilter = ContentTypeFilter

export function parseOriginParam(value: string | null): ContentTypeFilter {
  if (value === "real" || value === "ai") return value
  return "all"
}

/** @deprecated Use filterByContentType from lib/filters */
export function filterVideosByOrigin(
  videos: TalentVideo[],
  origin: ContentTypeFilter,
): TalentVideo[] {
  return filterByContentType(videos, origin)
}
