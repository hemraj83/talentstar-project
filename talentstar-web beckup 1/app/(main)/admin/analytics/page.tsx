import Link from "next/link"
import { getAnalyticsSnapshot } from "@/lib/analytics"
import { formatCount, formatDuration } from "@/lib/format"
import {
  TopVideosBarChart,
  CategoryViewsBarChart,
  CompletionVsSkipLineChart,
} from "@/components/admin/AnalyticsCharts"
import {
  FaArrowLeft,
  FaChartBar,
  FaEye,
  FaHeart,
  FaShareAlt,
  FaThumbsDown,
  FaThumbsUp,
  FaTags,
  FaVideo,
} from "react-icons/fa"

export const metadata = {
  title: "Analytics — TalentStar Admin",
  description: "Video performance analytics and insights.",
}

export default async function AdminAnalyticsPage() {
  const analytics = await getAnalyticsSnapshot()

  const totalViews = analytics.videos.reduce((s, v) => s + v.totalViews, 0)
  const totalLikes = analytics.videos.reduce((s, v) => s + v.likes, 0)
  const totalShares = analytics.videos.reduce((s, v) => s + v.shares, 0)
  const avgCompletion =
    analytics.videos.length > 0
      ? Math.round(
          analytics.videos.reduce((s, v) => s + v.completionRate, 0) / analytics.videos.length,
        )
      : 0
  const avgSkip =
    analytics.videos.length > 0
      ? Math.round(
          analytics.videos.reduce((s, v) => s + v.skipRate, 0) / analytics.videos.length,
        )
      : 0

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-white/5 hover:text-[var(--ts-text)]"
          >
            <FaArrowLeft />
            Back
          </Link>
          <h1 className="text-2xl font-bold text-[var(--ts-text)]">Analytics</h1>
        </div>
      </div>

      {/* Summary cards */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <SummaryCard label="Total Views" value={formatCount(totalViews)} icon={<FaEye />} />
        <SummaryCard label="Total Likes" value={formatCount(totalLikes)} icon={<FaHeart />} />
        <SummaryCard label="Total Shares" value={formatCount(totalShares)} icon={<FaShareAlt />} />
        <SummaryCard label="Avg Completion" value={`${avgCompletion}%`} icon={<FaThumbsUp />} />
        <SummaryCard label="Avg Skip Rate" value={`${avgSkip}%`} icon={<FaThumbsDown />} />
        <SummaryCard label="Videos" value={String(analytics.videos.length)} icon={<FaVideo />} />
      </div>

      {/* Top performing */}
      <section className="mb-10">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-[var(--ts-text)]">
          <FaThumbsUp className="text-[var(--ts-primary)]" />
          Top Performing Videos
        </h2>
        <div className="ts-card overflow-hidden p-4">
          <TopVideosBarChart videos={analytics.topPerforming} />
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[500px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-[var(--ts-text-2)]">
                <th className="pb-2 pr-4">Video</th>
                <th className="pb-2 pr-4">Views</th>
                <th className="pb-2 pr-4">Likes</th>
                <th className="pb-2 pr-4">Shares</th>
                <th className="pb-2 pr-4">Completion</th>
                <th className="pb-2">Avg Watch</th>
              </tr>
            </thead>
            <tbody>
              {analytics.topPerforming.map((v) => (
                <tr key={v.id} className="border-b border-white/5">
                  <td className="py-2 pr-4 font-medium">{v.title}</td>
                  <td className="py-2 pr-4">{formatCount(v.totalViews)}</td>
                  <td className="py-2 pr-4">{formatCount(v.likes)}</td>
                  <td className="py-2 pr-4">{formatCount(v.shares)}</td>
                  <td className="py-2 pr-4">{v.completionRate}%</td>
                  <td className="py-2">{formatDuration(v.avgWatchTimeSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Worst performing */}
      <section className="mb-10">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-[var(--ts-text)]">
          <FaThumbsDown className="text-amber-500" />
          Worst Performing Videos
        </h2>
        <div className="ts-card overflow-hidden p-4">
          <TopVideosBarChart videos={analytics.worstPerforming} />
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[500px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-[var(--ts-text-2)]">
                <th className="pb-2 pr-4">Video</th>
                <th className="pb-2 pr-4">Views</th>
                <th className="pb-2 pr-4">Skip Rate</th>
                <th className="pb-2 pr-4">Completion</th>
                <th className="pb-2">Avg Watch</th>
              </tr>
            </thead>
            <tbody>
              {analytics.worstPerforming.map((v) => (
                <tr key={v.id} className="border-b border-white/5">
                  <td className="py-2 pr-4 font-medium">{v.title}</td>
                  <td className="py-2 pr-4">{formatCount(v.totalViews)}</td>
                  <td className="py-2 pr-4 text-amber-400">{v.skipRate}%</td>
                  <td className="py-2 pr-4">{v.completionRate}%</td>
                  <td className="py-2">{formatDuration(v.avgWatchTimeSeconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Trending categories */}
      <section className="mb-10">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-[var(--ts-text)]">
          <FaTags className="text-[var(--ts-accent)]" />
          Trending Categories
        </h2>
        <div className="ts-card overflow-hidden p-4">
          <CategoryViewsBarChart categories={analytics.trendingCategories} />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {analytics.trendingCategories.map((c) => (
            <div
              key={c.category}
              className="ts-card flex items-center justify-between rounded-lg p-4"
            >
              <span className="font-medium">{c.category}</span>
              <div className="text-right text-sm text-[var(--ts-text-2)]">
                <div>{formatCount(c.totalViews)} views</div>
                <div>{c.videoCount} videos · {Math.round(c.avgCompletionRate)}% avg completion</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Completion vs Skip */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-[var(--ts-text)]">
          <FaChartBar className="text-emerald-500" />
          Completion vs Skip Rate (Top 10)
        </h2>
        <div className="ts-card overflow-hidden p-4">
          <CompletionVsSkipLineChart videos={analytics.topPerforming} />
        </div>
      </section>
    </div>
  )
}

function SummaryCard({
  label,
  value,
  icon,
}: {
  label: string
  value: string
  icon: React.ReactNode
}) {
  return (
    <div className="ts-card flex flex-col gap-1 rounded-lg p-4">
      <span className="text-xs text-[var(--ts-text-2)]">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-[var(--ts-primary)]">{icon}</span>
        <span className="text-lg font-semibold">{value}</span>
      </div>
    </div>
  )
}
