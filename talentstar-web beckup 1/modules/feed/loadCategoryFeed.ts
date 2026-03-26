import { unstable_noStore as noStore } from "next/cache"
import { parseTalentCategory } from "@/lib/parseCategory"
import { filterByCategory } from "@/lib/filters"
import { loadHomePageData, type HomePageData } from "@/modules/feed/loadHomeData"

/** Normalize URL segment: lowercase, hyphenated, trimmed. */
export function normalizeCategoryRouteSlug(raw: string): string {
  return decodeURIComponent(raw.trim())
    .toLowerCase()
    .replace(/\s+/g, "-")
}

/** URL slugs supported by category feed routes (excluding `all`, which is home). */
export const CATEGORY_ROUTE_SLUGS = [
  "singing",
  "dance",
  "acting",
  "comedy",
  "magic",
  "limitless",
] as const

export type CategoryRouteSlug = (typeof CATEGORY_ROUTE_SLUGS)[number]

const SLUG_LABELS: Record<string, string> = {
  all: "All",
  singing: "Singing",
  dance: "Dance",
  acting: "Acting",
  comedy: "Comedy",
  magic: "Magic",
  limitless: "Limitless",
}

export function categoryRouteLabel(slug: string): string {
  const key = slug.trim().toLowerCase()
  return SLUG_LABELS[key] ?? slug
}

export type CategoryFeedData = HomePageData & {
  routeSlug: string
  label: string
}

/**
 * Server-only: same pipeline as home, scoped by talent category.
 * Uses `noStore()` so category feeds are never served from the Full Route Cache with stale data.
 */
export async function loadCategoryFeed(rawSlug: string): Promise<CategoryFeedData | null> {
  noStore()

  const slug = normalizeCategoryRouteSlug(rawSlug)

  if (process.env.NODE_ENV === "development") {
    // eslint-disable-next-line no-console -- category feed debug (terminal)
    console.log("[loadCategoryFeed] Fetching category:", slug)
  }

  if (slug === "all") return null

  const category = parseTalentCategory(slug)
  if (!category) return null

  const home = await loadHomePageData()

  return {
    rankedAll: filterByCategory(home.rankedAll, category),
    trendingAll: filterByCategory(home.trendingAll, category),
    liveStreams: home.liveStreams.filter(
      (s: (typeof home.liveStreams)[number]) => s.category === category,
    ),
    creatorsEnriched: home.creatorsEnriched,
    routeSlug: slug,
    label: SLUG_LABELS[slug] ?? categoryRouteLabel(slug),
  }
}
