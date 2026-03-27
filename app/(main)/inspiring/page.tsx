import Link from "next/link"
import { creators, videos } from "@/data/videos"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { enrichCreatorsWithSettings } from "@/lib/creatorSettingsStore"
import { creatorMapFromList } from "@/lib/creatorMap"
import { getTrustMultiplierMapForVideos } from "@/lib/trustScoreStore"
import { buildInspiringRanking } from "@/lib/inspiringRanking"
import MediumVideoCard from "@/components/home/MediumVideoCard"

export const metadata = {
  title: "Inspiring Talent — TalentStar",
  description: "Story-led performances ranked by engagement and watch time.",
}

export default async function InspiringPage() {
  const uploads = await getUploads()
  const uploadedVideos = uploads.map(uploadedToTalentVideo)
  const allVideos = await applyEngagementToVideos([...uploadedVideos, ...videos])
  const creatorsEnriched = await enrichCreatorsWithSettings(creators)
  const creatorMap = creatorMapFromList(creatorsEnriched)
  const trustMap = await getTrustMultiplierMapForVideos(allVideos)
  const ranked = buildInspiringRanking(allVideos, creatorMap, trustMap)

  return (
    <div className="space-y-8 px-4 py-8 sm:px-6">
      <div>
        <div className="text-sm text-[var(--ts-text-2)]">Program</div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Inspiring Talent
        </h1>
        <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
          Discover story-led performances — sorted by trending engagement and total watch time.
        </p>
        <Link
          href="/"
          className="mt-4 inline-block text-sm font-semibold text-rose-300/90 hover:underline"
        >
          ← Home
        </Link>
      </div>

      {ranked.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-white/55">
          No inspiring program videos yet. Upload with the Inspiring Talent category or follow inspiring
          creators.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {ranked.map((v) => (
            <MediumVideoCard key={v.id} video={v} />
          ))}
        </div>
      )}
    </div>
  )
}
