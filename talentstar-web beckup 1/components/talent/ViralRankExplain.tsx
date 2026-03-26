"use client"

import { useCallback, useState } from "react"
import { FaChevronDown, FaChevronUp, FaInfoCircle } from "react-icons/fa"

type ExplainPayload = {
  videoId: string
  creatorId: string
  trustScore: number
  trustFeedMultiplier: number
  trustMultiplierOverride: number | null
  trustMultiplierUsed: number
  signals: {
    completionRate: number
    avgWatchSeconds: number
    likeRate: number
    commentRate: number
    shareRate: number
    engagementRate: number
    interactionBalance: number
    suspiciousBotScore: number
  }
  organic: number
  watchQuality: number
  trustNorm: number
  positiveBoost: number
  fakePenalty: number
  rawMultBeforeClamp: number
  multiplier: number
}

export default function ViralRankExplain({
  videoId,
  enabled,
}: {
  videoId: string
  enabled: boolean
}) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [data, setData] = useState<ExplainPayload | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setErr(null)
    try {
      const res = await fetch(`/api/viral/explain?videoId=${encodeURIComponent(videoId)}`)
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErr(typeof json?.error === "string" ? json.error : "Could not load explain data")
        return
      }
      setData(json as ExplainPayload)
    } catch {
      setErr("Network error")
    } finally {
      setLoading(false)
    }
  }, [videoId])

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next && !data && !loading) void load()
  }

  if (!enabled) return null

  return (
    <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 px-4 py-3">
      <button
        type="button"
        onClick={toggle}
        className="flex w-full items-center justify-between gap-2 text-left text-sm font-semibold text-cyan-100/90 transition hover:text-cyan-50 ts-focus-ring"
      >
        <span className="inline-flex items-center gap-2">
          <FaInfoCircle className="opacity-80" />
          Why this rank? (AI Viral)
        </span>
        {open ? <FaChevronUp className="shrink-0 opacity-70" /> : <FaChevronDown className="shrink-0 opacity-70" />}
      </button>
      <p className="mt-1 text-xs text-white/45">
        Shown in development or when{" "}
        <code className="rounded bg-white/10 px-1 py-0.5 text-[10px]">NEXT_PUBLIC_ENABLE_VIRAL_EXPLAIN=true</code>.
      </p>

      {open && (
        <div className="mt-3 space-y-3 text-xs text-white/80">
          {loading && <div className="text-white/55">Loading…</div>}
          {err && <div className="text-amber-200/90">{err}</div>}
          {data && (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div className="rounded-lg bg-black/25 px-2 py-1.5">
                  <div className="text-[10px] uppercase text-white/45">Viral multiplier</div>
                  <div className="font-mono text-sm text-cyan-200">{data.multiplier.toFixed(3)}</div>
                </div>
                <div className="rounded-lg bg-black/25 px-2 py-1.5">
                  <div className="text-[10px] uppercase text-white/45">Trust score</div>
                  <div className="font-mono text-sm">{data.trustScore}</div>
                </div>
                <div className="rounded-lg bg-black/25 px-2 py-1.5">
                  <div className="text-[10px] uppercase text-white/45">Trust × feed</div>
                  <div className="font-mono text-sm">{data.trustMultiplierUsed.toFixed(3)}</div>
                </div>
              </div>
              <div className="rounded-lg bg-black/20 px-2 py-2 font-mono text-[11px] leading-relaxed text-white/70">
                <div>Organic mix {data.organic.toFixed(3)} · Watch quality {data.watchQuality.toFixed(3)}</div>
                <div>Trust norm {data.trustNorm.toFixed(3)} · Boost +{data.positiveBoost.toFixed(3)}</div>
                <div>Bot/fake penalty −{data.fakePenalty.toFixed(3)} · Raw {data.rawMultBeforeClamp.toFixed(3)}</div>
                <div className="mt-1 text-white/50">
                  Completion {data.signals.completionRate.toFixed(2)} · Bot risk {data.signals.suspiciousBotScore.toFixed(2)}
                </div>
              </div>
              <details className="rounded-lg bg-black/25">
                <summary className="cursor-pointer px-2 py-1.5 text-xs text-white/55">Raw JSON</summary>
                <pre className="max-h-48 overflow-auto rounded-b-lg border-t border-white/10 p-2 text-[10px] text-white/60">
                  {JSON.stringify(data, null, 2)}
                </pre>
              </details>
            </>
          )}
        </div>
      )}
    </div>
  )
}
