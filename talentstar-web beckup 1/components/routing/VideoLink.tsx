"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, type ComponentProps } from "react"
import { putVideoPrefetch } from "@/lib/client/videoPrefetchCache"

type LinkProps = ComponentProps<typeof Link>

export type VideoLinkProps = LinkProps & {
  videoId: string
}

const loadingIds = new Set<string>()

function warmVideoPayload(videoId: string): void {
  if (loadingIds.has(videoId)) return
  loadingIds.add(videoId)
  void fetch(`/api/video/${encodeURIComponent(videoId)}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { video?: import("@/lib/types").TalentVideo } | null) => {
      if (d?.video) putVideoPrefetch(videoId, d.video)
    })
    .catch(() => {})
    .finally(() => {
      loadingIds.delete(videoId)
    })
}

/**
 * Video navigation: `router.prefetch` + `/api/video/[id]` JSON into LRU cache (last 5).
 * Hover / focus warms route + payload before click.
 */
export default function VideoLink({
  href,
  videoId,
  onPointerEnter,
  onFocus,
  ...rest
}: VideoLinkProps) {
  const router = useRouter()

  const warm = useCallback(() => {
    router.prefetch(typeof href === "string" ? href : String(href))
    warmVideoPayload(videoId)
  }, [href, router, videoId])

  return (
    <Link
      {...rest}
      href={href}
      prefetch
      onPointerEnter={(e) => {
        warm()
        onPointerEnter?.(e)
      }}
      onFocus={(e) => {
        warm()
        onFocus?.(e)
      }}
    />
  )
}
