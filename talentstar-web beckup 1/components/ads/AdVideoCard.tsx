"use client"

import { useEffect, useRef, useCallback } from "react"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import type { AdRecord } from "@/lib/ads"

const CLICK_DEBOUNCE_MS = 2000

export default function AdVideoCard({ ad }: { ad: AdRecord }) {
  const lastClickRef = useRef(0)
  const impressionSentRef = useRef(false)

  useEffect(() => {
    if (impressionSentRef.current) return
    impressionSentRef.current = true
    fetch("/api/ads/impression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adId: ad.id }),
    }).catch(() => {})
  }, [ad.id])

  const handleLearnMore = useCallback(() => {
    const now = Date.now()
    if (now - lastClickRef.current < CLICK_DEBOUNCE_MS) return
    lastClickRef.current = now

    fetch("/api/ads/click", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adId: ad.id }),
    }).catch(() => {})

    if (ad.redirectUrl) {
      window.open(ad.redirectUrl, "_blank", "noopener,noreferrer")
    }
  }, [ad.id, ad.redirectUrl])

  return (
    <article className="ts-card group overflow-hidden rounded-[var(--ts-radius)] ts-focus-ring">
      <div className="relative aspect-video w-full overflow-hidden bg-black/30">
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/0 to-black/10 opacity-100 transition group-hover:opacity-90" />
        <ImageWithFallback
          src={ad.thumbnail}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
          loading="lazy"
        />
        <div className="absolute left-2 top-2 inline-flex items-center rounded-lg bg-amber-500/90 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-black ring-1 ring-white/20">
          Sponsored
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-white">
              {ad.title}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLearnMore}
          className="mt-3 w-full rounded-xl ts-btn-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[var(--ts-primary)]/25 transition hover:opacity-95 ts-focus-ring"
        >
          Learn More
        </button>
      </div>
    </article>
  )
}
