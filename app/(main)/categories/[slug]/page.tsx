import Link from "next/link"
import { videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { parseTalentCategory } from "@/lib/parseCategory"
import { applyFilters } from "@/lib/filters"
import { categoryDisplayLabel } from "@/lib/categoryLabels"
import MediumVideoCard from "@/components/home/MediumVideoCard"
import { notFound } from "next/navigation"
import { homeVideoGridClass } from "@/components/home/HomeSection"

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const decoded = decodeURIComponent(slug)
  const category = parseTalentCategory(decoded)
  if (!category) notFound()

  const uploads = await getUploads()
  const merged = await applyEngagementToVideos([
    ...uploads.map(uploadedToTalentVideo),
    ...videos,
  ])

  const finalVideos = applyFilters(merged, category, "real")

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div>
        <Link href="/" className="text-sm font-semibold text-rose-300/90 hover:underline">
          ← Home
        </Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {categoryDisplayLabel(category)}
        </h1>
        <p className="mt-2 text-sm text-white/55">
          {finalVideos.length} video{finalVideos.length === 1 ? "" : "s"} in this category
        </p>
      </div>

      {finalVideos.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-white/55">
          Content coming soon
        </p>
      ) : (
        <div className={`mt-4 ${homeVideoGridClass}`}>
          {finalVideos.map((v) => (
            <MediumVideoCard key={v.id} video={v} />
          ))}
        </div>
      )}
    </div>
  )
}
