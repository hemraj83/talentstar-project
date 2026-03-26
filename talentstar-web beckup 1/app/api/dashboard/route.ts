import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { creators } from "@/data/videos"
import { videos } from "@/data/videos"
import { getTransactionsToUser } from "@/lib/db"
import { getUploads } from "@/lib/uploads"
import { getVideoByIdOrUpload } from "@/lib/uploads"
import { getEngagementDeltas } from "@/lib/engagementStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

const CACHE_TTL_MS = 10_000
const cache = new Map<string, { data: unknown; expiresAt: number }>()

function getDateKey(d: Date, daysBack = 0): string {
  const x = new Date(d)
  x.setDate(x.getDate() - daysBack)
  return x.toISOString().slice(0, 10)
}

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    const cached = cache.get(userId)
    if (cached && Date.now() < cached.expiresAt) {
      return NextResponse.json(cached.data)
    }

    const creator = creators.find((c) => c.id === userId)
    if (!creator) return NextResponse.json({ error: "Creator not found" }, { status: 404 })

    const transactions = await getTransactionsToUser(userId)
    const earningTypes = new Set(["tip", "gift", "unlock", "support", "comment_unlock", "dm_unlock", "referral_bonus", "brand_deal"])
    const earningTxs = transactions.filter((t) => earningTypes.has(t.type) && t.toUserId === userId)

    const now = new Date()
    const todayStart = getDateKey(now)
    const weekStart = getDateKey(now, 6)
    const monthStart = getDateKey(now, 29)

    let totalCoins = 0
    let todayCoins = 0
    let weekCoins = 0
    let monthCoins = 0
    const byDay: Record<string, number> = {}

    for (let i = 0; i < 7; i++) {
      byDay[getDateKey(now, i)] = 0
    }

    for (const t of earningTxs) {
      totalCoins += t.amount
      const day = t.createdAt.slice(0, 10)
      if (day >= todayStart) todayCoins += t.amount
      if (day >= weekStart) weekCoins += t.amount
      if (day >= monthStart) monthCoins += t.amount
      if (day in byDay) byDay[day] += t.amount
    }

    const last7Days = [6, 5, 4, 3, 2, 1, 0].map((d) => ({
      date: getDateKey(now, d),
      coins: byDay[getDateKey(now, d)] ?? 0,
    }))

    const recentTransactions = earningTxs
      .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))
      .slice(0, 10)
      .map((t) => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        fromUserId: t.fromUserId,
        createdAt: t.createdAt,
      }))

    const supporterMap = new Map<string, number>()
    for (const t of earningTxs) {
      if (t.fromUserId && t.fromUserId !== "system" && t.fromUserId !== "platform") {
        supporterMap.set(t.fromUserId, (supporterMap.get(t.fromUserId) ?? 0) + t.amount)
      }
    }
    const topSupporters = Array.from(supporterMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([userId, amount]) => ({ userId, amount }))

    const creatorVideos = userId === "upload"
      ? (await getUploads()).map((u) => ({ id: u.id, title: u.title }))
      : videos.filter((v) => v.creatorId === userId).map((v) => ({ id: v.id, title: v.title }))

    const videoEarnings: Record<string, number> = {}
    for (const t of earningTxs) {
      if (t.videoId) {
        videoEarnings[t.videoId] = (videoEarnings[t.videoId] ?? 0) + t.amount
      }
    }

    let totalViews = 0
    let totalLikes = 0
    const contentPerformance: Array<{ videoId: string; title: string; views: number; earnings: number }> = []

    for (const v of creatorVideos) {
      const vid = await getVideoByIdOrUpload(v.id)
      const engagement = await getEngagementDeltas(v.id)
      const views = (vid?.stats?.views ?? 0) + (engagement?.deltaViews ?? 0)
      const likes = (vid?.stats?.likes ?? 0) + Object.keys(engagement?.likedBy ?? {}).length
      totalViews += views
      totalLikes += likes
      contentPerformance.push({
        videoId: v.id,
        title: v.title,
        views,
        earnings: videoEarnings[v.id] ?? 0,
      })
    }

    contentPerformance.sort((a, b) => b.earnings - a.earnings)

    const prevWeekCoins = earningTxs
      .filter((t) => {
        const day = t.createdAt.slice(0, 10)
        return day >= getDateKey(now, 13) && day < weekStart
      })
      .reduce((s, t) => s + t.amount, 0)
    const growthPct = prevWeekCoins > 0 ? Math.round(((weekCoins - prevWeekCoins) / prevWeekCoins) * 100) : (weekCoins > 0 ? 100 : 0)

    const data = {
      totalCoins,
      todayCoins,
      weekCoins,
      monthCoins,
      growthPct,
      totalFollowers: creator.followers,
      totalVideos: creatorVideos.length,
      totalLikes,
      totalViews,
      last7Days,
      recentTransactions,
      topSupporters,
      contentPerformance: contentPerformance.slice(0, 5),
      creatorName: creator.displayName,
    }

    cache.set(userId, { data, expiresAt: Date.now() + CACHE_TTL_MS })
    return NextResponse.json(data)
  } catch (e) {
    logApiError(e, { route: "/api/dashboard" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
