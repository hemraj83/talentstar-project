"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { useClientUserId } from "@/lib/useClientUserId"
import type { TalentCategory } from "@/lib/types"

const CATEGORIES: TalentCategory[] = ["singing", "dance", "magic", "comedy"]

export default function MatchmakingLoader() {
  const router = useRouter()
  const params = useSearchParams()
  const category = (params.get("category") ?? "singing") as TalentCategory
  const { userId, ready } = useClientUserId()
  const [status, setStatus] = useState<"idle" | "searching" | "error">("idle")
  const [message, setMessage] = useState<string | null>(null)
  const cancelled = useRef(false)

  const tryMatch = useCallback(async () => {
    if (!userId) return
    setStatus("searching")
    setMessage(null)
    try {
      const res = await fetch("/api/battles/quick-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, category }),
      })
      const data = (await res.json()) as { matched?: boolean; battle?: { battleId?: string }; error?: string }
      if (cancelled.current) return
      if (!res.ok) {
        setStatus("error")
        setMessage(data.error ?? "Matchmaking failed")
        return
      }
      if (data.matched && data.battle?.battleId) {
        router.replace(`/battle/${encodeURIComponent(data.battle.battleId)}`)
        return
      }
      setMessage("Still searching for an opponent in this category…")
    } catch {
      if (!cancelled.current) {
        setStatus("error")
        setMessage("Network error")
      }
    }
  }, [userId, category, router])

  useEffect(() => {
    cancelled.current = false
    if (!ready || !userId) return
    void tryMatch()
    const id = window.setInterval(() => void tryMatch(), 3200)
    return () => {
      cancelled.current = true
      window.clearInterval(id)
    }
  }, [ready, userId, tryMatch])

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4">
      <div className="relative mb-10">
        <div className="h-28 w-28 rounded-full border-2 border-amber-500/30 border-t-amber-400 animate-spin" />
        <div
          className="pointer-events-none absolute inset-0 m-auto h-16 w-16 rounded-full bg-red-600/20 blur-xl animate-pulse"
          aria-hidden
        />
        <span className="absolute inset-0 flex items-center justify-center text-3xl" aria-hidden>
          ⚔️
        </span>
      </div>
      <h1 className="text-xl font-extrabold tracking-tight text-white">Finding opponent…</h1>
      <p className="mt-2 text-center text-sm text-white/50">
        Category:{" "}
        <span className="font-semibold text-amber-200/90">
          {CATEGORIES.includes(category) ? category : "singing"}
        </span>
      </p>
      {message ? <p className="mt-4 max-w-md text-center text-xs text-white/45">{message}</p> : null}
      {status === "error" ? (
        <p className="mt-2 text-sm text-red-300/90">{message}</p>
      ) : null}
      <button
        type="button"
        onClick={() => router.push("/battle")}
        className="ts-focus-ring mt-10 rounded-xl border border-white/15 bg-white/5 px-8 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/10"
      >
        Cancel
      </button>
    </div>
  )
}
