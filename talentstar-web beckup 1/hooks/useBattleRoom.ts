"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { ArenaBattle } from "@/lib/battleTypes"

type PsychologyPayload = {
  nearWin: boolean
  urgencySeconds: number | null
}

const DEFAULT_INTERVAL = 2600

export function useBattleRoom(
  battleId: string,
  opts?: { enabled?: boolean; intervalMs?: number; liveEndpoint?: boolean },
) {
  const enabled = opts?.enabled ?? true
  const intervalMs = opts?.intervalMs ?? DEFAULT_INTERVAL
  const liveEndpoint = opts?.liveEndpoint ?? false
  const [battle, setBattle] = useState<ArenaBattle | null>(null)
  const [psychology, setPsychology] = useState<PsychologyPayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const lastFetch = useRef(0)

  const fetchBattle = useCallback(async () => {
    const now = Date.now()
    if (now - lastFetch.current < 400) return
    lastFetch.current = now
    const url = liveEndpoint
      ? `/api/battle/live?battleId=${encodeURIComponent(battleId)}`
      : `/api/battles/${encodeURIComponent(battleId)}`
    const res = await fetch(url, { cache: "no-store" })
    if (!res.ok) {
      if (res.status === 404) setError("not_found")
      else setError("failed")
      setBattle(null)
      return
    }
    const data = (await res.json()) as {
      battle?: ArenaBattle
      psychology?: PsychologyPayload
    }
    setError(null)
    if (data.battle) setBattle(data.battle)
    if (data.psychology) setPsychology(data.psychology)
  }, [battleId, liveEndpoint])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    void (async () => {
      await fetchBattle()
      if (!cancelled) setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [enabled, fetchBattle])

  const status = battle?.status
  useEffect(() => {
    if (!enabled || !status) return
    const active = ["matchmaking", "invited", "countdown", "live"].includes(status)
    if (!active) return
    const t = setInterval(() => void fetchBattle(), intervalMs)
    return () => clearInterval(t)
  }, [status, enabled, fetchBattle, intervalMs])

  return { battle, psychology, error, loading, refetch: fetchBattle }
}
