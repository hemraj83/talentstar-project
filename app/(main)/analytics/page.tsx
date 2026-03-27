import Link from "next/link"
import VideoLink from "@/components/routing/VideoLink"
import { buildAnalyticsDashboard } from "@/lib/analyticsDashboard"
import { formatCount } from "@/lib/format"

function dayShort(dateISO: string) {
  // `YYYY-MM-DD` -> `Mon 17`
  const d = new Date(`${dateISO}T00:00:00.000Z`)
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n))
}

function DailyGrowthChart({
  data,
}: {
  data: Array<{ date: string; views: number; likes: number; comments: number; shares: number }>
}) {
  const w = 820
  const h = 240
  const padL = 42
  const padR = 16
  const padT = 18
  const padB = 30
  const innerW = w - padL - padR
  const innerH = h - padT - padB

  const maxV = Math.max(
    1,
    ...data.flatMap((d) => [d.views, d.likes, d.comments, d.shares]),
  )

  const n = data.length
  const xAt = (i: number) => padL + (n <= 1 ? 0 : (i * innerW) / (n - 1))
  const yAt = (v: number) => padT + innerH - (v / maxV) * innerH

  function line(values: number[]) {
    return values
      .map((v, i) => `${xAt(i).toFixed(2)},${yAt(v).toFixed(2)}`)
      .join(" ")
  }

  const viewsPts = line(data.map((d) => d.views))
  const likesPts = line(data.map((d) => d.likes))
  const commentsPts = line(data.map((d) => d.comments))
  const sharesPts = line(data.map((d) => d.shares))

  return (
    <div className="ts-card-glow rounded-[var(--ts-radius)] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-white">Daily Growth</div>
          <div className="text-xs text-[var(--ts-text-2)] mt-1">
            Views, Likes, Comments, Shares (last {data.length} days)
          </div>
        </div>
        <div className="hidden text-xs text-white/60 sm:block">
          Auto-updates from your engagement events
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-3xl border border-white/10 bg-black/20">
        <svg width="100%" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Daily growth chart">
          {/* Grid */}
          {Array.from({ length: 4 }).map((_, i) => {
            const y = padT + (i * innerH) / 3
            return (
              <line
                key={i}
                x1={padL}
                x2={w - padR}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={1}
              />
            )
          })}

          {/* Series */}
          <polyline
            points={viewsPts}
            fill="none"
            stroke="rgba(236,72,153,0.95)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            points={likesPts}
            fill="none"
            stroke="rgba(249,115,22,0.9)"
            strokeWidth={2.2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            points={commentsPts}
            fill="none"
            stroke="rgba(168,85,247,0.9)"
            strokeWidth={2.2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <polyline
            points={sharesPts}
            fill="none"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* X labels (sparse) */}
          {data.map((d, i) => {
            const step = clamp(Math.floor(n / 6), 1, 5)
            if (i % step !== 0 && i !== n - 1) return null
            return (
              <text
                key={d.date}
                x={xAt(i)}
                y={h - 12}
                textAnchor="middle"
                fontSize="11"
                fill="rgba(255,255,255,0.55)"
              >
                {dayShort(d.date)}
              </text>
            )
          })}

          {/* Tooltip dots (no interactivity; keep minimal) */}
          {data.map((d, i) => {
            const x = xAt(i)
            const y = yAt(d.views)
            return (
              <circle
                key={d.date}
                cx={x}
                cy={y}
                r={2.4}
                fill="rgba(236,72,153,0.95)"
                opacity={0.8}
              />
            )
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-white/70">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: "rgba(236,72,153,0.95)" }} /> Views
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: "rgba(249,115,22,0.9)" }} /> Likes
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: "rgba(168,85,247,0.9)" }} /> Comments
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: "rgba(255,255,255,0.55)" }} /> Shares
        </span>
      </div>
    </div>
  )
}

export default async function AnalyticsPage() {
  const data = await buildAnalyticsDashboard(14)

  const creatorsTop = data.creators.slice(0, 6)
  const trending = data.trending.slice(0, 5)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Platform analytics</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Analytics Dashboard
          </h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Track platform growth and creator performance using your engagement events.
          </p>
        </div>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Total views" value={formatCount(data.totals.views)} />
        <MetricCard label="Likes" value={formatCount(data.totals.likes)} />
        <MetricCard label="Comments" value={formatCount(data.totals.comments)} />
        <MetricCard label="Shares" value={formatCount(data.totals.shares)} />
      </div>

      <DailyGrowthChart data={data.dailyGrowth} />

      {/* Creator dashboard */}
      <div className="ts-card rounded-[var(--ts-radius)] p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">Creator performance</div>
            <div className="text-xs text-[var(--ts-text-2)] mt-1">
              Video & engagement stats by creator
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {creatorsTop.map((c) => (
            <div
              key={c.creatorId}
              className="rounded-3xl border border-white/10 bg-black/20 p-4 transition hover:shadow-lg hover:shadow-[rgba(236,72,153,0.08)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.avatarUrl}
                    alt=""
                    loading="lazy"
                    className="h-10 w-10 rounded-2xl object-cover ring-1 ring-white/10"
                  />
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {c.displayName}
                    </div>
                    <div className="text-xs text-[var(--ts-text-2)]">@{c.handle}</div>
                  </div>
                </div>
                <span className="rounded-full bg-white/5 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/10">
                  {c.uploads} uploads
                </span>
              </div>

              {c.topVideo ? (
                <VideoLink
                  href={`/video/${c.topVideo.videoId}`}
                  videoId={c.topVideo.videoId}
                  className="mt-3 block rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition hover:bg-white/7 ts-focus-ring"
                >
                  <div className="text-xs text-white/70">Top video</div>
                  <div className="mt-1 line-clamp-2 text-sm font-semibold text-white">
                    {c.topVideo.title}
                  </div>
                  <div className="mt-2 text-xs text-white/60">
                    Watch time: {Math.round(c.topVideo.watchTimeSeconds).toLocaleString()}s
                  </div>
                </VideoLink>
              ) : null}

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <MiniStat label="Views" value={formatCount(c.views)} />
                <MiniStat label="Likes" value={formatCount(c.likes)} />
                <MiniStat label="Comments" value={formatCount(c.comments)} />
                <MiniStat label="Shares" value={formatCount(c.shares)} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Trending */}
      <div className="ts-card-glow rounded-[var(--ts-radius)] p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">Trending videos</div>
            <div className="text-xs text-white/65 mt-1">
              Watch-time-first trending picks
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {trending.map((v) => (
            <VideoLink
              key={v.videoId}
              href={`/video/${v.videoId}`}
              videoId={v.videoId}
              className="flex items-center justify-between gap-4 rounded-3xl border border-white/10 bg-black/20 p-4 transition hover:bg-white/[0.06] ts-focus-ring"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-white">{v.title}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/60">
                  <span className="truncate">@{v.creatorHandle}</span>
                  <span className="h-1 w-1 rounded-full bg-white/20" />
                  <span>{formatCount(v.watchTimeSeconds)} watch seconds</span>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-white/75">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--ts-primary)]" /> {formatCount(v.views)} views
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--ts-accent)]" /> {formatCount(v.likes)} likes
                </span>
              </div>
            </VideoLink>
          ))}
        </div>
      </div>
    </div>
  )
}

function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="ts-card rounded-[var(--ts-radius)] p-5">
      <div className="text-xs font-semibold text-white/70">{label}</div>
      <div className="mt-2 text-2xl font-extrabold tracking-tight">{value}</div>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
      <div className="text-xs text-white/55">{label}</div>
      <div className="mt-1 text-xs font-semibold text-white tabular-nums">{value}</div>
    </div>
  )
}

