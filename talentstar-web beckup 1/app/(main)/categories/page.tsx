import Link from "next/link"
import { videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { categoryDisplayLabel } from "@/lib/categoryLabels"
import type { TalentCategory } from "@/lib/types"

const VIDEO_CATEGORIES: TalentCategory[] = [
  "singing",
  "dance",
  "acting",
  "comedy",
  "magic",
  "gymnastics",
  "yoga",
  "voice",
  "math",
  "unique",
  "inspiring",
  "limitless",
]

export default async function CategoriesPage() {
  const uploads = await getUploads()
  const merged = await applyEngagementToVideos([
    ...uploads.map(uploadedToTalentVideo),
    ...videos,
  ])

  const counts = new Map<TalentCategory, number>()
  for (const v of merged) counts.set(v.category, (counts.get(v.category) ?? 0) + 1)

  return (
    <div className="space-y-6">
      <div>
        <div className="text-sm text-[var(--ts-text-2)]">Explore by talent</div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Categories
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {VIDEO_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={`/categories/${c}`}
            className="group rounded-3xl border border-white/5 bg-white/[0.03] p-5 transition hover:translate-y-[-2px] hover:bg-white/[0.05] ts-focus-ring"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">{categoryDisplayLabel(c)}</div>
                <div className="mt-1 text-sm text-[var(--ts-text-2)]">
                  {counts.get(c) ?? 0} videos
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--ts-accent)]/15 px-3 py-2 text-xs font-semibold text-white ring-1 ring-[var(--ts-accent)]/25">
                Explore
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

