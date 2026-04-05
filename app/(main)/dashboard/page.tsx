"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import Link from "next/link"
import { creators } from "@/data/videos"
import PageContainer from "@/components/layout/PageContainer"
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts"
import {
  FaArrowLeft,
  FaStar,
  FaFire,
  FaChartLine,
  FaTrophy,
  FaVideo,
  FaHeart,
  FaEye,
  FaUsers,
} from "react-icons/fa"

const GOLD = "#FFD700"
const POLL_INTERVAL_MS = 5000

type DashboardData = {
  totalCoins: number
  todayCoins: number
  weekCoins: number
  monthCoins: number
  growthPct: number
  totalFollowers: number
  totalVideos: number
  totalLikes: number
  totalViews: number
  last7Days: { date: string; coins: number }[]
  recentTransactions: {
    id: string
    type: string
    amount: number
    fromUserId: string
    createdAt: string
  }[]
  topSupporters: { userId: string; amount: number }[]
  contentPerformance: { videoId: string; title: string; views: number; earnings: number }[]
  creatorName: string
}

function formatDateShort(d: string) {
  const dt = new Date(d)
  return dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
}

function formatType(t: string) {
  const map: Record<string, string> = {
    tip: "Tip",
    gift: "Gift",
    unlock: "Unlock",
    support: "Support",
    comment_unlock: "Comment",
    dm_unlock: "DM",
    referral_bonus: "Referral",
    brand_deal: "Brand",
  }
  return map[t] ?? t
}

/** Animated counter that smoothly transitions when value increases (e.g. new tip) */
function AnimatedCounter({
  value,
  prefix = "",
  suffix = "",
  className = "",
  style,
}: {
  value: number
  prefix?: string
  suffix?: string
  className?: string
  style?: React.CSSProperties
}) {
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(value)
  const rafRef = useRef<number | null>(null)
  const mountedRef = useRef(false)

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      prevRef.current = value
      return
    }
    if (value === prevRef.current) return
    const from = prevRef.current
    const to = value
    const duration = 600
    const start = performance.now()

    const tick = (now: number) => {
      const elapsed = now - start
      const t = Math.min(1, elapsed / duration)
      const eased = 1 - Math.pow(1 - t, 2)
      const next = Math.round(from + (to - from) * eased)
      setDisplay(next)
      if (t >= 1) prevRef.current = to
      else rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [value])

  return (
    <span className={className} style={style}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-in">
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="ts-card rounded-2xl p-6">
            <div className="ts-skeleton-shimmer h-4 w-24 rounded" />
            <div className="mt-2 h-10 w-32 rounded ts-skeleton-shimmer" />
          </div>
        ))}
      </div>
      <div className="ts-card rounded-2xl p-6">
        <div className="ts-skeleton-shimmer mb-4 h-4 w-40 rounded" />
        <div className="h-48 rounded ts-skeleton-shimmer" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="ts-card rounded-2xl p-6">
          <div className="ts-skeleton-shimmer mb-4 h-4 w-36 rounded" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-12 rounded ts-skeleton-shimmer" />
            ))}
          </div>
        </div>
        <div className="ts-card rounded-2xl p-6">
          <div className="ts-skeleton-shimmer mb-4 h-4 w-32 rounded" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 rounded ts-skeleton-shimmer" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const [selectedId, setSelectedId] = useState(creators[0]?.id ?? "")
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    if (!selectedId) return
    try {
      const res = await fetch(`/api/dashboard?userId=${encodeURIComponent(selectedId)}`)
      if (!res.ok) return
      const json = await res.json()
      setData(json)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [selectedId])

  useEffect(() => {
    setLoading(true)
    fetchData()
  }, [fetchData])

  useEffect(() => {
    if (!selectedId) return
    const id = setInterval(fetchData, POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [selectedId, fetchData])

  const d = data ?? {
    totalCoins: 0,
    todayCoins: 0,
    weekCoins: 0,
    monthCoins: 0,
    growthPct: 0,
    totalFollowers: 0,
    totalVideos: 0,
    totalLikes: 0,
    totalViews: 0,
    last7Days: [],
    recentTransactions: [],
    topSupporters: [],
    contentPerformance: [],
    creatorName: "",
  }

  const topPercent = d.totalCoins > 0 ? Math.min(99, Math.floor(50 + d.growthPct * 0.5)) : 0
  const progressPct = Math.min(100, (d.todayCoins / 1000) * 100)

  if (loading && !data) {
    return (
      <PageContainer className="max-w-6xl py-8">
        <div className="mb-6 flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/70 transition hover:bg-white/5 hover:text-white"
          >
            <FaArrowLeft />
            Back
          </Link>
          <h1 className="text-2xl font-bold text-white">Creator Earnings</h1>
        </div>
        <DashboardSkeleton />
      </PageContainer>
    )
  }

  return (
    <PageContainer className="max-w-6xl py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/70 transition hover:bg-white/5 hover:text-white"
          >
            <FaArrowLeft />
            Back
          </Link>
          <h1 className="text-2xl font-bold text-white">Creator Earnings</h1>
        </div>
        <div>
          <label className="block text-xs font-semibold text-white/50">Creator</label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm font-medium text-white focus:border-[#FFD700]/50 focus:outline-none focus:ring-2 focus:ring-[#FFD700]/30"
          >
            {creators.map((c) => (
              <option key={c.id} value={c.id}>
                @{c.handle} — {c.displayName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Motivational copy */}
      <div className="mb-6 rounded-2xl border border-[#FFD700]/20 bg-gradient-to-r from-[#FFD700]/5 to-transparent px-5 py-4">
        <p className="text-lg font-semibold text-white">
          You earned <span style={{ color: GOLD }}>₹{d.todayCoins}</span> today 🔥
        </p>
        <p className="mt-1 text-sm text-white/60">
          Top {100 - topPercent}% creator • Keep growing!
        </p>
      </div>

      {/* A. HERO METRICS */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="ts-card overflow-hidden rounded-2xl border border-[#FFD700]/15 bg-gradient-to-br from-[#FFD700]/10 to-transparent p-6">
          <div className="flex items-center gap-2 text-sm font-medium text-white/60">
            <FaStar className="text-[#FFD700]" />
            Total Earnings
          </div>
          <AnimatedCounter
            value={d.totalCoins}
            prefix="₹"
            className="mt-2 block text-3xl font-extrabold sm:text-4xl"
            style={{ color: GOLD }}
          />
          <p className="mt-1 text-xs text-white/50">All-time coins earned</p>
        </div>
        <div className="ts-card overflow-hidden rounded-2xl border border-[#FFD700]/15 bg-gradient-to-br from-[#FFD700]/10 to-transparent p-6">
          <div className="flex items-center gap-2 text-sm font-medium text-white/60">
            <FaFire className="text-[#FFD700]" />
            Today
          </div>
          <AnimatedCounter
            value={d.todayCoins}
            prefix="₹"
            className="mt-2 block text-3xl font-extrabold sm:text-4xl"
            style={{ color: GOLD }}
          />
          <p className="mt-1 text-xs text-white/50">Earnings today</p>
        </div>
        <div className="ts-card overflow-hidden rounded-2xl border border-[#FFD700]/15 bg-gradient-to-br from-[#FFD700]/10 to-transparent p-6">
          <div className="flex items-center gap-2 text-sm font-medium text-white/60">
            <FaChartLine className="text-[#FFD700]" />
            Growth
          </div>
          <span
            className={`mt-2 block text-3xl font-extrabold sm:text-4xl ${d.growthPct >= 0 ? "text-emerald-400" : "text-red-400"}`}
          >
            {d.growthPct >= 0 ? "+" : ""}{d.growthPct}%
          </span>
          <p className="mt-1 text-xs text-white/50">Week-over-week</p>
        </div>
      </div>

      {/* B. EARNING GRAPH */}
      <div className="ts-card mb-8 rounded-2xl p-6">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <FaChartLine className="text-[#FFD700]" />
          Last 7 Days
        </h3>
        <div className="h-56 sm:h-64">
          {d.last7Days.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={d.last7Days}>
                <defs>
                  <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFD700" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#FFD700" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatDateShort}
                  stroke="rgba(255,255,255,0.4)"
                  tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                />
                <YAxis
                  stroke="rgba(255,255,255,0.4)"
                  tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  contentStyle={{
                    background: "#18181b",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "12px",
                  }}
                  labelFormatter={(label) =>
                    typeof label === "string" ? formatDateShort(label) : String(label ?? "")
                  }
                  formatter={(value: unknown) => [`₹${Number(value ?? 0)}`, "Coins"]}
                />
                <Area
                  type="monotone"
                  dataKey="coins"
                  stroke="#FFD700"
                  strokeWidth={2}
                  fill="url(#goldGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-xl bg-white/5 text-white/40">
              No earnings data yet
            </div>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={FaUsers} label="Followers" value={d.totalFollowers} />
        <StatCard icon={FaVideo} label="Videos" value={d.totalVideos} />
        <StatCard icon={FaHeart} label="Likes" value={d.totalLikes} />
        <StatCard icon={FaEye} label="Views" value={d.totalViews} />
      </div>

      {/* C. RECENT TRANSACTIONS + D. TOP SUPPORTERS */}
      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        <div className="ts-card rounded-2xl p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
            Recent Transactions
          </h3>
          <div className="space-y-2">
            {d.recentTransactions.length === 0 ? (
              <p className="py-8 text-center text-sm text-white/40">No transactions yet</p>
            ) : (
              d.recentTransactions.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-[#FFD700]/20 px-2 py-0.5 text-xs font-medium text-[#FFD700]">
                      {formatType(t.type)}
                    </span>
                    <span className="text-sm text-white/70">
                      {t.fromUserId === "system" || t.fromUserId === "platform"
                        ? "Platform"
                        : `@${t.fromUserId.slice(0, 8)}`}
                    </span>
                  </div>
                  <span className="font-semibold text-[#FFD700]">₹{t.amount}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="ts-card rounded-2xl p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
            <FaTrophy className="text-[#FFD700]" />
            Top Supporters
          </h3>
          <div className="space-y-2">
            {d.topSupporters.length === 0 ? (
              <p className="py-8 text-center text-sm text-white/40">No supporters yet</p>
            ) : (
              d.topSupporters.map((s, i) => (
                <div
                  key={s.userId}
                  className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold"
                      style={{
                        background: i === 0 ? "rgba(255,215,0,0.3)" : "rgba(255,255,255,0.1)",
                        color: i === 0 ? GOLD : "white",
                      }}
                    >
                      {i + 1}
                    </span>
                    <span className="text-sm text-white/80">@{s.userId.slice(0, 10)}</span>
                  </div>
                  <span className="font-semibold text-[#FFD700]">₹{s.amount.toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* E. CONTENT PERFORMANCE */}
      <div className="ts-card mb-8 rounded-2xl p-6">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
          <FaVideo className="text-[#FFD700]" />
          Best Performing Videos
        </h3>
        <div className="space-y-2">
          {d.contentPerformance.length === 0 ? (
            <p className="py-8 text-center text-sm text-white/40">No videos yet</p>
          ) : (
            d.contentPerformance.map((v) => (
              <div
                key={v.videoId}
                className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3"
              >
                <span className="truncate text-sm text-white/90">{v.title || "Untitled"}</span>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-white/50">{v.views} views</span>
                  <span className="font-semibold text-[#FFD700]">₹{v.earnings}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Progress bar + badge */}
      <div className="ts-card rounded-2xl p-6">
        <h3 className="mb-3 text-sm font-semibold text-white/70">Today&apos;s progress</h3>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${progressPct}%`,
              background: "linear-gradient(90deg, #FFD700, #f5c542)",
            }}
          />
        </div>
        <p className="mt-2 text-xs text-white/50">₹{d.todayCoins} / ₹1,000 daily goal</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-[#FFD700]/20 px-3 py-1 text-xs font-medium text-[#FFD700]">
            Creator
          </span>
          {d.totalCoins >= 1000 && (
            <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-400">
              ₹1K Earned
            </span>
          )}
          {d.totalCoins >= 10000 && (
            <span className="rounded-full bg-[#FFD700]/30 px-3 py-1 text-xs font-medium text-[#FFD700]">
              Star Creator
            </span>
          )}
        </div>
      </div>
    </PageContainer>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: number
}) {
  return (
    <div className="ts-card rounded-xl p-4">
      <Icon className="mb-1 text-[#FFD700]/70" />
      <div className="text-2xl font-bold text-white">{value.toLocaleString()}</div>
      <div className="text-xs text-white/50">{label}</div>
    </div>
  )
}
