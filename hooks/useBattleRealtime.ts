"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { ArenaBattle } from "@/lib/battleTypes"
import { getBattleWebSocketUrl } from "@/lib/wsClientUrl"
import { useBattleRoom } from "@/hooks/useBattleRoom"
import { fetchWsTokenClient, CREDENTIALS_INCLUDE } from "@/lib/sessionClient"

type PsychologyPayload = {
  nearWin: boolean
  urgencySeconds: number | null
}

function computePsychology(b: ArenaBattle | null): PsychologyPayload | null {
  if (!b) return null
  const total = b.scores.sideA + b.scores.sideB
  const diff =
    total > 0
      ? Math.abs(b.scores.sideA - b.scores.sideB) / Math.max(b.scores.sideA, b.scores.sideB, 0.001)
      : 0
  return {
    nearWin: diff < 0.03 && b.status === "live",
    urgencySeconds:
      b.status === "live" && b.liveEndsAtISO
        ? Math.max(0, Math.floor((Date.parse(b.liveEndsAtISO) - Date.now()) / 1000))
        : null,
  }
}

type WsMsg = {
  type?: string
  battle?: ArenaBattle
  scores?: { A?: number; B?: number }
  error?: string
}

/**
 * WebSocket-first battle sync with HTTP polling fallback (/api/battle/live).
 */
export function useBattleRealtime(battleId: string, userId: string | null, ready: boolean) {
  const [wsConnected, setWsConnected] = useState(false)
  const [wsBattle, setWsBattle] = useState<ArenaBattle | null>(null)
  const wsRef = useRef<WebSocket | null>(null)

  const pollEnabled = !(wsConnected && wsBattle)
  const poll = useBattleRoom(battleId, {
    enabled: pollEnabled && !!battleId && ready,
    liveEndpoint: true,
  })
  const { refetch: pollRefetch } = poll

  const battle = wsBattle ?? poll.battle
  const psychology = useMemo(() => computePsychology(battle), [battle])
  const transport: "ws" | "polling" = wsConnected && wsBattle ? "ws" : "polling"

  useEffect(() => {
    if (!ready || !userId || !battleId) return

    let cancelled = false
    let ws: WebSocket | null = null

    void (async () => {
      const token = await fetchWsTokenClient("battle")
      if (cancelled || !token) {
        setWsConnected(false)
        return
      }
      const url = getBattleWebSocketUrl(token)
      try {
        ws = new WebSocket(url)
      } catch {
        setWsConnected(false)
        return
      }
      if (cancelled) {
        ws.close()
        return
      }
      wsRef.current = ws

      ws.onopen = () => {
        setWsConnected(true)
        ws?.send(JSON.stringify({ type: "join_battle", battleId }))
      }

      ws.onmessage = (ev) => {
        let msg: WsMsg
        try {
          msg = JSON.parse(ev.data as string) as WsMsg
        } catch {
          return
        }
        const t = String(msg.type ?? "")
        if (t === "battle_update" && msg.battle) {
          setWsBattle(msg.battle)
          return
        }
        if (t === "score_update" && msg.scores && typeof msg.scores.A === "number" && typeof msg.scores.B === "number") {
          setWsBattle((prev) => {
            if (!prev) return prev
            return {
              ...prev,
              scores: {
                ...prev.scores,
                sideA: msg.scores!.A!,
                sideB: msg.scores!.B!,
              },
            }
          })
          return
        }
        if (t === "battle_end" && msg.battle) {
          setWsBattle(msg.battle)
          return
        }
      }

      ws.onclose = () => {
        setWsConnected(false)
        setWsBattle(null)
        wsRef.current = null
      }

      ws.onerror = () => {
        setWsConnected(false)
      }
    })()

    return () => {
      cancelled = true
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [battleId, userId, ready])

  const sendViaWsOrRest = useCallback(
    async (
      wsType: "send_support" | "send_gift" | "vote",
      body: Record<string, unknown>,
      restUrl: string,
      restBody: Record<string, unknown>,
    ) => {
      if (!userId) return { ok: false as const, error: "no_user" }
      const socket = wsRef.current
      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: wsType, ...body }))
        return { ok: true as const }
      }
      const res = await fetch(restUrl, {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(restBody),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) return { ok: false as const, error: data.error ?? "failed" }
      await pollRefetch()
      return { ok: true as const }
    },
    [userId, pollRefetch],
  )

  const sendSupport = useCallback(
    async (side: "a" | "b", coins: number) => {
      return sendViaWsOrRest(
        "send_support",
        { side, coins },
        `/api/battles/${encodeURIComponent(battleId)}/support`,
        { side, coins },
      )
    },
    [battleId, sendViaWsOrRest],
  )

  const sendGift = useCallback(
    async (side: "a" | "b") => {
      return sendViaWsOrRest(
        "send_gift",
        { side },
        `/api/battles/${encodeURIComponent(battleId)}/gift`,
        { side },
      )
    },
    [battleId, sendViaWsOrRest],
  )

  const sendVote = useCallback(
    async (side: "a" | "b", packs: number) => {
      return sendViaWsOrRest(
        "vote",
        { side, packs },
        `/api/battles/${encodeURIComponent(battleId)}/vote`,
        { side, packs },
      )
    },
    [battleId, sendViaWsOrRest],
  )

  const loading = !battle && poll.loading

  return {
    battle,
    psychology,
    error: poll.error,
    loading,
    refetch: pollRefetch,
    transport,
    wsConnected,
    sendSupport,
    sendGift,
    sendVote,
  }
}
