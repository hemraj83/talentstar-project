"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import type { TalentVideo } from "@/lib/types"
import useAnonUserId from "@/lib/useAnonUserId"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import { filterByCategory, type CategoryFilter } from "@/lib/filters"
import type { HomePageData } from "@/modules/feed/loadHomeData"
import { normalizeTalentVideo, normalizeTalentVideos } from "@/lib/normalizeTalentVideo"
import { videos as fallbackStaticVideos } from "@/data/videos"
import MediumVideoCard from "@/components/home/MediumVideoCard"
import StaggerGrid from "@/components/motion/StaggerGrid"
import {
  HomeSection,
  HomeSectionHeader,
  homeVideoGridClass,
} from "@/components/home/HomeSection"
import FeaturedGrid from "@/components/home/FeaturedGrid"
import HeroSpotlight from "@/components/home/HeroSpotlight"
const RightWidgets = dynamic(() => import("@/components/home/RightWidgets"), {
  loading: () => <div className="min-h-[200px] rounded-2xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />,
})
const FeaturedInspiringRow = dynamic(() => import("@/components/home/FeaturedInspiringRow"), {
  loading: () => <div className="h-28 w-full rounded-2xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />,
})
const LiveNowRow = dynamic(() => import("@/components/home/LiveNowRow"), {
  loading: () => <div className="h-48 rounded-2xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />,
})
const CompetitionBattlesRow = dynamic(() => import("@/components/home/CompetitionBattlesRow"), {
  loading: () => <div className="h-48 rounded-2xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />,
})
const HomeFeedBottomRows = dynamic(() => import("@/components/home/HomeFeedBottomRows"), {
  loading: () => <div className="h-96 rounded-2xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />,
})

const ROW_VIDEOS = 6

function VideoGridSkeleton() {
  return (
    <div className={homeVideoGridClass}>
      {Array.from({ length: ROW_VIDEOS }).map((_, i) => (
        <div key={`sk-${i}`} className="space-y-3">
          <div className="aspect-video w-full overflow-hidden rounded-xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
          <div className="flex gap-3">
            <div className="h-9 w-9 shrink-0 rounded-full ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-[88%] rounded ts-skeleton" />
              <div className="h-3 w-1/2 rounded ts-skeleton" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function FeedEmptyBanner() {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-10 text-center text-sm text-white/75">
      Content coming soon
    </div>
  )
}

type Props = {
  initialData: HomePageData
}

/**
 * Home `/` — SSR `safeVideos` is always the source of truth; `/api/feed/home-rows` only
 * reorders/enhances. Never blank: API failure falls back to SSR merge + static demo videos.
 */
export default function HomeFeed({ initialData }: Props) {
  const feedData = initialData
  const { rankedAll, trendingAll, liveStreams, creatorsEnriched } = feedData

  const userId = useAnonUserId()
  const [homeOrdered, setHomeOrdered] = useState<TalentVideo[]>([])
  const [loading, setLoading] = useState(false)
  const [miniVideo, setMiniVideo] = useState<TalentVideo | null>(null)
  const [showMiniPlayer, setShowMiniPlayer] = useState(false)
  const [showHero, setShowHero] = useState(false)
  const [feedTab, setFeedTab] = useState<"forYou" | "following">("forYou")
  const [followingVideos, setFollowingVideos] = useState<TalentVideo[]>([])
  const [followingOffset, setFollowingOffset] = useState<number | null>(0)
  const [followingLoading, setFollowingLoading] = useState(false)

  /** STEP 2: merge SSR lists; dedupe by id so overlapping ranked/trending entries don’t duplicate React keys. */
  const allVideos = useMemo((): TalentVideo[] => {
    const merged = [...(rankedAll || []), ...(trendingAll || [])]
    const byId = new Map<string, TalentVideo>()
    for (const v of merged) {
      if (!byId.has(v.id)) byId.set(v.id, v)
    }
    return Array.from(byId.values())
  }, [rankedAll, trendingAll])

  const safeVideos = useMemo(() => {
    if (allVideos.length > 0) return normalizeTalentVideos(allVideos)
    return normalizeTalentVideos(fallbackStaticVideos.length ? [...fallbackStaticVideos] : [])
  }, [allVideos])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      setLoading(true)
    })

    const url = `/api/feed/home-rows?userId=${encodeURIComponent(userId ?? "")}`

    ;(async () => {
      try {
        const res = await fetch(url, { credentials: CREDENTIALS_INCLUDE })
        if (!res.ok) {
          if (process.env.NODE_ENV === "development") {
            console.warn("HomeRows API failed, using fallback", res.status, url)
          }
          if (!cancelled) setHomeOrdered([])
          return
        }
        const data = (await res.json()) as { recommended?: TalentVideo[]; trending?: TalentVideo[] }
        const rec = Array.isArray(data.recommended) ? data.recommended.map(normalizeTalentVideo) : []
        const trend = Array.isArray(data.trending) ? data.trending.map(normalizeTalentVideo) : []
        const ids = new Set(rec.map((v) => v.id))
        // API "homeOrdered" equivalent: recommended ∪ trending (same order as route JSON).
        const ordered = [...rec, ...trend.filter((x) => !ids.has(x.id))]
        if (!cancelled) setHomeOrdered(ordered)
      } catch (e) {
        if (process.env.NODE_ENV === "development") {
          console.warn("HomeRows API failed, using fallback", e)
        }
        if (!cancelled) setHomeOrdered([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userId])

  const orderedPool = useMemo(() => {
    if (homeOrdered.length === 0) return safeVideos
    const orderedIds = new Set(homeOrdered.map((v) => v.id))
    const rest = safeVideos.filter((v) => !orderedIds.has(v.id))
    return normalizeTalentVideos([...homeOrdered, ...rest])
  }, [safeVideos, homeOrdered])

  const activeCategory: CategoryFilter = "all"

  const finalVideos = useMemo(
    () => normalizeTalentVideos(filterByCategory(orderedPool, activeCategory)),
    [orderedPool],
  )

  const creatorByIdMap = useMemo(
    () => new Map((creatorsEnriched ?? []).map((c) => [c.id, c])),
    [creatorsEnriched],
  )

  const recommendedRowVideos = useMemo(() => finalVideos.slice(0, ROW_VIDEOS), [finalVideos])

  const trendingRowVideos = useMemo(() => {
    const recIds = new Set(recommendedRowVideos.map((v) => v.id))
    return finalVideos.filter((v) => !recIds.has(v.id)).slice(0, ROW_VIDEOS)
  }, [finalVideos, recommendedRowVideos])

  useEffect(() => {
    if (typeof window === "undefined") return
    const onPreviewFocus = (event: Event) => {
      const detail = (event as CustomEvent<{ video?: TalentVideo }>).detail
      if (detail?.video) setMiniVideo(normalizeTalentVideo(detail.video))
    }
    window.addEventListener("ts_preview_focus", onPreviewFocus as EventListener)
    return () => window.removeEventListener("ts_preview_focus", onPreviewFocus as EventListener)
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = window.requestAnimationFrame(() => {
        setShowMiniPlayer(window.scrollY > 900 && Boolean(miniVideo))
        raf = 0
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    onScroll()
    return () => {
      window.removeEventListener("scroll", onScroll)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [miniVideo])

  const feedBodyEmpty = !loading && finalVideos.length === 0
  const showTrendingRow = finalVideos.length > 0 && trendingRowVideos.length > 0
  const activeVideos = feedTab === "following" ? followingVideos : finalVideos
  const feedBodyEmptyActive = !loading && activeVideos.length === 0

  const loadFollowing = useCallback(
    async (append: boolean) => {
      if (followingLoading) return
      const start = append ? followingOffset : 0
      if (start == null) return
      setFollowingLoading(true)
      try {
        const res = await fetch(`/api/videos/following?limit=12&offset=${start}`, {
          credentials: CREDENTIALS_INCLUDE,
        })
        if (!res.ok) return
        const data = (await res.json()) as { videos?: TalentVideo[]; nextOffset?: number | null }
        const incoming = Array.isArray(data.videos) ? data.videos.map(normalizeTalentVideo) : []
        setFollowingVideos((prev) => (append ? [...prev, ...incoming] : incoming))
        setFollowingOffset(typeof data.nextOffset === "number" ? data.nextOffset : null)
      } finally {
        setFollowingLoading(false)
      }
    },
    [followingLoading, followingOffset],
  )

  useEffect(() => {
    if (feedTab !== "following") return
    if (followingVideos.length > 0) return
    void loadFollowing(false)
  }, [feedTab, followingVideos.length, loadFollowing])

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <HomeSection className="!mt-0">
        <FeaturedGrid onSpotlightClick={() => setShowHero(true)} />
      </HomeSection>

      {showHero ? (
        <HomeSection>
          <HeroSpotlight onClose={() => setShowHero(false)} />
        </HomeSection>
      ) : null}

      <HomeSection>
        <FeaturedInspiringRow videos={finalVideos} creatorByIdMap={creatorByIdMap} />
      </HomeSection>

      <HomeSection>
        <div className="inline-flex rounded-full border border-white/10 bg-white/[0.02] p-1">
          <button
            type="button"
            onClick={() => setFeedTab("forYou")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${feedTab === "forYou" ? "bg-white text-black" : "text-white/80 hover:text-white"}`}
          >
            For You
          </button>
          <button
            type="button"
            onClick={() => setFeedTab("following")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${feedTab === "following" ? "bg-white text-black" : "text-white/80 hover:text-white"}`}
          >
            Following
          </button>
        </div>
      </HomeSection>

      {feedBodyEmptyActive ? (
        <HomeSection>
          <FeedEmptyBanner />
        </HomeSection>
      ) : (
        <HomeSection>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-4 lg:items-start">
            <div className="min-w-0 space-y-10 lg:col-span-3">
              <div className="space-y-4">
                <HomeSectionHeader
                  emoji={feedTab === "following" ? "👥" : "🎬"}
                  title={feedTab === "following" ? "Following Feed" : "Recommended Videos"}
                  subtitle={
                    feedTab === "following"
                      ? "Latest uploads from creators you follow."
                      : "Personalized from your watch history, likes, and follows."
                  }
                />
                {loading && activeVideos.length === 0 ? (
                  <VideoGridSkeleton />
                ) : (
                  <StaggerGrid className={homeVideoGridClass} layoutGroupId="home-recommended">
                    {(feedTab === "following" ? activeVideos : recommendedRowVideos).map((v, i, arr) => (
                      <MediumVideoCard
                        key={v.id}
                        video={v}
                        nextVideoUrl={arr[i + 1]?.videoUrl}
                      />
                    ))}
                  </StaggerGrid>
                )}
                {feedTab === "following" && followingOffset != null ? (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => void loadFollowing(true)}
                      disabled={followingLoading}
                      className="rounded-lg border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white/85 hover:bg-white/10 disabled:opacity-70"
                    >
                      {followingLoading ? "Loading..." : "Load more"}
                    </button>
                  </div>
                ) : null}
              </div>

              {feedTab !== "following" && showTrendingRow ? (
                <div className="space-y-4">
                  <HomeSectionHeader
                    emoji="📈"
                    title="Trending Videos"
                    subtitle="Strong engagement velocity and recent watch-time growth."
                    action={
                      <Link
                        href="/trending"
                        className="text-xs font-semibold text-rose-300/90 hover:underline sm:text-sm"
                      >
                        See all
                      </Link>
                    }
                  />
                  <StaggerGrid className={homeVideoGridClass} layoutGroupId="home-trending">
                    {trendingRowVideos.map((v, i, arr) => (
                      <MediumVideoCard
                        key={v.id}
                        video={v}
                        nextVideoUrl={arr[i + 1]?.videoUrl}
                      />
                    ))}
                  </StaggerGrid>
                </div>
              ) : null}
            </div>

            <div className="min-w-0 lg:col-span-1">
              <div className="space-y-4 lg:sticky lg:top-20 lg:max-h-[min(100vh-6rem,560px)] lg:overflow-y-auto lg:overscroll-contain lg:pr-0.5">
                <RightWidgets />
              </div>
            </div>
          </div>
        </HomeSection>
      )}

      <HomeSection>
        <LiveNowRow initialStreams={liveStreams ?? []} />
      </HomeSection>

      <HomeSection>
        <CompetitionBattlesRow />
      </HomeSection>

      {!feedBodyEmptyActive ? (
        <HomeFeedBottomRows videos={finalVideos} creatorByIdMap={creatorByIdMap} />
      ) : null}

      {showMiniPlayer && miniVideo ? (
        <div className="animate-in fixed bottom-5 right-5 z-[80] w-[280px] overflow-hidden rounded-xl border border-white/15 bg-black/80 shadow-2xl backdrop-blur">
          <video
            src={miniVideo.videoUrl}
            poster={miniVideo.thumbnailUrl}
            muted
            playsInline
            autoPlay
            loop
            preload="metadata"
            className="aspect-video w-full object-cover"
          />
          <div className="flex items-center justify-between gap-2 p-2">
            <p className="line-clamp-1 text-xs font-semibold text-white/85">{miniVideo.title}</p>
            <button
              type="button"
              onClick={() => setShowMiniPlayer(false)}
              className="rounded bg-white/10 px-2 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/15"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
