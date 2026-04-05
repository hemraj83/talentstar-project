"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { TalentVideo } from "@/lib/types"
import VideoFeed from "@/components/talent/VideoFeed"
import FeedWithItems, { type FeedItem } from "@/components/talent/FeedWithItems"
import VideoCardSkeleton from "@/components/talent/VideoCardSkeleton"
import useAnonUserId from "@/lib/useAnonUserId"
import type { OriginFilter } from "@/lib/contentOriginFilter"

function appendOriginParam(p: URLSearchParams, origin: OriginFilter) {
  if (origin !== "all") p.set("origin", origin)
}

function countVideosInItems(items: FeedItem[]): number {
  return items.filter((i) => i.type === "video").length
}

function trimItemsToMaxVideos(items: FeedItem[], maxVideos: number): FeedItem[] {
  if (maxVideos <= 0) return []
  let videoCount = 0
  for (const it of items) if (it.type === "video") videoCount += 1
  if (videoCount <= maxVideos) return items
  const out: FeedItem[] = []
  let keptVideos = 0
  // Keep the most recent items by trimming from the head until <= maxVideos videos remain.
  // (This is a memory cap; UI stays the same, just bounded.)
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]!
    if (it.type === "video") {
      if (keptVideos >= maxVideos) continue
      keptVideos += 1
    }
    out.push(it)
  }
  out.reverse()
  return out
}

export default function InfiniteVideoFeed({
  endpoint,
  seed,
  initialVideos,
  initialItems,
  limit = 12,
  personalized = false,
  origin = "all",
}: {
  endpoint: string // e.g. "/api/home-feed" or "/api/trending-feed"
  seed?: string
  initialVideos: TalentVideo[]
  initialItems?: FeedItem[]
  limit?: number
  personalized?: boolean
  /** Filter feed: real vs AI vs all (must match API `origin` param). */
  origin?: OriginFilter
}) {
  const defaultItems: FeedItem[] = useMemo(
    () => initialVideos.map((v) => ({ type: "video" as const, video: v })),
    [initialVideos],
  )
  const [items, setItems] = useState<FeedItem[]>(initialItems ?? defaultItems)
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const useItemsMode = initialItems != null || items.some((i) => i.type === "ad")

  const offsetRef = useRef(countVideosInItems(initialItems ?? defaultItems))
  const loadingMoreRef = useRef(false)
  const hasMoreRef = useRef(true)
  const abortRef = useRef<AbortController | null>(null)
  const userId = useAnonUserId()
  const userIdRef = useRef<string | null>(null)
  const didFetchPersonalizedFirstRef = useRef(false)
  const skipFirstOriginRefetchRef = useRef(true)

  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const KEEP_MAX_VIDEOS = 48

  useEffect(() => {
    const start = initialItems ?? defaultItems
    offsetRef.current = countVideosInItems(start)
    setItems(start)
    setHasMore(true)
    setLoadingMore(false)
    loadingMoreRef.current = false
    hasMoreRef.current = true
    setError(null)
    didFetchPersonalizedFirstRef.current = false
  }, [initialVideos, initialItems, defaultItems])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    userIdRef.current = personalized ? userId : null
  }, [personalized, userId])

  // If personalized feed is enabled, re-fetch the first page once we have userId
  // so the list is properly ordered for this viewer.
  useEffect(() => {
    if (!personalized) return
    if (!userId) return
    if (didFetchPersonalizedFirstRef.current) return
    didFetchPersonalizedFirstRef.current = true

    void (async () => {
      try {
        const p = new URLSearchParams()
        p.set("offset", "0")
        p.set("limit", String(limit))
        if (userIdRef.current) p.set("userId", userIdRef.current)
        if (seed) p.set("seed", seed)
        appendOriginParam(p, origin)

        const res = await fetch(`${endpoint}?${p.toString()}`)
        if (!res.ok) return
        const data = (await res.json()) as {
          videos?: TalentVideo[]
          items?: FeedItem[]
          hasMore: boolean
        }
        const pageItems = Array.isArray(data.items)
          ? data.items
          : (Array.isArray(data.videos) ? data.videos.map((v) => ({ type: "video" as const, video: v })) : [])
        setItems(trimItemsToMaxVideos(pageItems, KEEP_MAX_VIDEOS))
        offsetRef.current = countVideosInItems(pageItems)
        setHasMore(Boolean(data.hasMore))
        hasMoreRef.current = Boolean(data.hasMore)
        setError(null)
      } catch {
        // ignore; user can still scroll with the non-personalized initial list.
      }
    })()
  }, [personalized, userId, endpoint, limit, seed, origin])

  useEffect(() => {
    if (skipFirstOriginRefetchRef.current) {
      skipFirstOriginRefetchRef.current = false
      return
    }
    let cancelled = false
    void (async () => {
      setLoadingMore(true)
      loadingMoreRef.current = true
      setError(null)
      try {
        const p = new URLSearchParams()
        p.set("offset", "0")
        p.set("limit", String(limit))
        if (seed) p.set("seed", seed)
        if (personalized && userId) p.set("userId", userId)
        appendOriginParam(p, origin)
        const res = await fetch(`${endpoint}?${p.toString()}`)
        if (!res.ok || cancelled) return
        const data = (await res.json()) as {
          videos?: TalentVideo[]
          items?: FeedItem[]
          hasMore: boolean
        }
        const pageItems = Array.isArray(data.items)
          ? data.items
          : Array.isArray(data.videos)
            ? data.videos.map((v) => ({ type: "video" as const, video: v }))
            : []
        if (cancelled) return
        setItems(trimItemsToMaxVideos(pageItems, KEEP_MAX_VIDEOS))
        offsetRef.current = countVideosInItems(pageItems)
        const nextHasMore = Boolean(data.hasMore)
        setHasMore(nextHasMore)
        hasMoreRef.current = nextHasMore
      } catch {
        if (!cancelled) setError("Could not load feed for this filter.")
      } finally {
        if (!cancelled) {
          setLoadingMore(false)
          loadingMoreRef.current = false
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [origin, endpoint, limit, seed, personalized, userId])

  const fetchNextPage = useCallback(
    async (nextOffset: number) => {
      if (loadingMoreRef.current) return

      const controller = new AbortController()
      abortRef.current?.abort()
      abortRef.current = controller

      setLoadingMore(true)
      loadingMoreRef.current = true
      setError(null)

    try {
      const p = new URLSearchParams()
      p.set("offset", String(nextOffset))
      p.set("limit", String(limit))
      if (seed) p.set("seed", seed)
      if (personalized && userIdRef.current) p.set("userId", userIdRef.current)
      appendOriginParam(p, origin)

      const res = await fetch(`${endpoint}?${p.toString()}`, { signal: controller.signal })
      if (!res.ok) {
        const msg = `Request failed (${res.status})`
        setError(msg)
        setHasMore(false)
        hasMoreRef.current = false
        return
      }

      const data = (await res.json()) as {
        videos?: TalentVideo[]
        items?: FeedItem[]
        hasMore: boolean
      }
      const pageItems = Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.videos)
          ? data.videos.map((v) => ({ type: "video" as const, video: v }))
          : []

      if (pageItems.length) {
        setItems((prev) => trimItemsToMaxVideos([...prev, ...pageItems], KEEP_MAX_VIDEOS))
        offsetRef.current = nextOffset + countVideosInItems(pageItems)
      }

      const nextHasMore = typeof data.hasMore === "boolean" ? data.hasMore : pageItems.length > 0
      setHasMore(nextHasMore)
      hasMoreRef.current = nextHasMore
      if (!pageItems.length) setError(null)
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return
      setError("Something went wrong while loading more videos.")
      setHasMore(false)
      hasMoreRef.current = false
    } finally {
      setLoadingMore(false)
      loadingMoreRef.current = false
    }
    },
    [endpoint, limit, seed, personalized, origin],
  )

  useEffect(() => {
    if (!sentinelRef.current) return
    const io = new IntersectionObserver(
      (entries) => {
        const v = entries[0]
        if (!v?.isIntersecting) return
        if (loadingMoreRef.current) return
        if (!hasMoreRef.current) return
        void fetchNextPage(offsetRef.current)
      },
      { root: null, threshold: 0.1 },
    )

    io.observe(sentinelRef.current)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchNextPage])

  const videos = useMemo(
    () => items.filter((i): i is FeedItem & { type: "video" } => i.type === "video").map((i) => i.video),
    [items],
  )

  return (
    <div className="space-y-6">
      {items.length ? (
        useItemsMode ? (
          <FeedWithItems items={items} />
        ) : (
          <VideoFeed videos={videos} />
        )
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: limit }).map((_, i) => (
            <VideoCardSkeleton key={i} />
          ))}
        </div>
      )}

      {loadingMore && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: Math.min(8, limit) }).map((_, i) => (
            <VideoCardSkeleton key={i} />
          ))}
        </div>
      )}

      <div ref={sentinelRef} className="h-8" />
      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 py-6">
          <p className="text-center text-sm text-red-400/90">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null)
              setHasMore(true)
              hasMoreRef.current = true
              void fetchNextPage(offsetRef.current)
            }}
            className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/15 ts-focus-ring"
          >
            Retry
          </button>
        </div>
      ) : !hasMore ? (
        <div className="text-center text-xs text-white/35">You reached the end.</div>
      ) : null}
    </div>
  )
}

