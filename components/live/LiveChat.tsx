"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { FaPaperPlane, FaThumbtack, FaTrash } from "react-icons/fa"
import { buildLiveWebSocketUrl } from "@/lib/liveWsClient"
import { safeScrollContainerToBottom } from "@/lib/uxSafe"
import { fetchWsTokenClient } from "@/lib/sessionClient"

type ChatMessage = {
  id: string
  userId: string
  message: string
  createdAt: string
  hidden?: boolean
}

type RemoteGiftPayload = {
  event: { id: string; userId: string; giftId: string; amount: number; createdAt: string }
  gift: { id: string; name: string; emoji: string; coins: number }
  fromUserId: string
}

export default function LiveChat({
  liveId = "",
  userId = null,
  isLive = false,
  isModerator = false,
  onViewerCount,
  onRemoteGift,
}: {
  liveId?: string
  userId?: string | null
  isLive?: boolean
  /** Broadcaster or listed moderator — pin / delete */
  isModerator?: boolean
  onViewerCount?: (count: number) => void
  onRemoteGift?: (payload: RemoteGiftPayload) => void
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [pinnedMessageId, setPinnedMessageId] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [posting, setPosting] = useState(false)
  const [wsConnected, setWsConnected] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const pingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchMessages = useCallback(async () => {
    if (!liveId) return
    try {
      const res = await fetch(`/api/live/chat?liveId=${encodeURIComponent(liveId)}`)
      if (res.ok) {
        const data = (await res.json()) as { messages?: unknown; pinnedMessageId?: string | null }
        const list = Array.isArray(data?.messages) ? data.messages : []
        setMessages(
          list.filter((m): m is ChatMessage => m && typeof m === "object" && typeof (m as ChatMessage).id === "string"),
        )
        if (typeof data.pinnedMessageId === "string" || data.pinnedMessageId === null) {
          setPinnedMessageId(data.pinnedMessageId ?? null)
        }
      }
    } catch {
      // ignore
    }
  }, [liveId])

  useEffect(() => {
    void fetchMessages()
  }, [fetchMessages])

  /** WebSocket: real-time chat + viewer + gifts + pins */
  useEffect(() => {
    if (!liveId || !userId || !isLive) {
      setWsConnected(false)
      return
    }

    let closed = false
    let ws: WebSocket | null = null

    void (async () => {
      const token = await fetchWsTokenClient("live")
      if (closed || !token) {
        setWsConnected(false)
        return
      }
      const url = buildLiveWebSocketUrl(liveId, token)
      try {
        ws = new WebSocket(url)
      } catch {
        setWsConnected(false)
        return
      }
      if (closed) {
        ws.close()
        return
      }
      wsRef.current = ws

      ws.onopen = () => {
        if (!closed) setWsConnected(true)
      }
      ws.onclose = () => {
        if (!closed) setWsConnected(false)
        wsRef.current = null
      }
      ws.onerror = () => {
        if (!closed) setWsConnected(false)
      }
      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(String(ev.data)) as Record<string, unknown>
          const type = String(data.type ?? "")
          if (type === "connected") {
            if (typeof data.viewerCount === "number") onViewerCount?.(data.viewerCount)
            if (typeof data.pinnedMessageId === "string" || data.pinnedMessageId === null) {
              setPinnedMessageId((data.pinnedMessageId as string | null) ?? null)
            }
            return
          }
          if (type === "viewer_count" && typeof data.count === "number") {
            onViewerCount?.(data.count)
            return
          }
          if (type === "chat_message" && data.message && typeof data.message === "object") {
            const msg = data.message as ChatMessage
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev
              return [...prev, msg].slice(-50)
            })
            return
          }
          if (type === "gift" && data.gift && data.event) {
            onRemoteGift?.({
              event: data.event as RemoteGiftPayload["event"],
              gift: data.gift as RemoteGiftPayload["gift"],
              fromUserId: String(data.fromUserId ?? ""),
            })
            return
          }
          if (type === "pinned") {
            const id = data.messageId
            setPinnedMessageId(typeof id === "string" ? id : null)
            return
          }
          if (type === "message_deleted" && typeof data.messageId === "string") {
            setMessages((prev) => prev.filter((m) => m.id !== data.messageId))
            setPinnedMessageId((p) => (p === data.messageId ? null : p))
            return
          }
        } catch {
          // ignore
        }
      }

      pingRef.current = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }))
        }
      }, 25_000)
    })()

    return () => {
      closed = true
      if (pingRef.current) clearInterval(pingRef.current)
      pingRef.current = null
      wsRef.current?.close()
      wsRef.current = null
    }
  }, [liveId, userId, isLive, onViewerCount, onRemoteGift])

  /** Fallback polling when WS down */
  useEffect(() => {
    if (!liveId || wsConnected) return
    const interval = setInterval(() => void fetchMessages(), 4000)
    return () => clearInterval(interval)
  }, [liveId, wsConnected, fetchMessages])

  useEffect(() => {
    safeScrollContainerToBottom(scrollRef.current, { maxRetries: 2, delayMs: 48 })
  }, [messages])

  const sendViaWs = (text: string) => {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return false
    ws.send(JSON.stringify({ type: "send_chat", message: text }))
    return true
  }

  const send = async () => {
    const text = draft.trim()
    if (!text || !userId || posting || !isLive) return
    setPosting(true)
    setDraft("")
    try {
      if (sendViaWs(text)) {
        setPosting(false)
        return
      }
      const res = await fetch("/api/live/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, liveId, message: text }),
      })
      if (res.ok) {
        const data = (await res.json()) as { message?: ChatMessage }
        const msg = data?.message
        if (msg && typeof msg.id === "string") {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]))
        }
      }
    } finally {
      setPosting(false)
    }
  }

  const moderate = async (action: "pin" | "unpin" | "delete", messageId: string) => {
    if (!userId || !liveId) return
    try {
      const res = await fetch("/api/live/moderate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, liveId, action, messageId }),
      })
      if (res.ok) {
        const data = (await res.json()) as { pinnedMessageId?: string | null }
        if (action === "unpin" || action === "pin") {
          setPinnedMessageId(typeof data.pinnedMessageId === "string" ? data.pinnedMessageId : action === "unpin" ? null : messageId)
        }
        if (action === "delete") {
          setMessages((prev) => prev.filter((m) => m.id !== messageId))
          setPinnedMessageId((p) => (p === messageId ? null : p))
        }
      }
    } catch {
      // ignore
    }
  }

  const lastMessages = messages.filter((m) => !m.hidden).slice(-50)
  const pinned = pinnedMessageId ? lastMessages.find((m) => m.id === pinnedMessageId) : null

  if (!liveId) {
    return (
      <div className="ts-card flex h-[520px] flex-col items-center justify-center rounded-2xl border border-white/10 p-4">
        <div className="text-4xl">💬</div>
        <div className="mt-4 text-lg font-semibold text-white">Live ended</div>
        <div className="mt-2 text-sm text-white/60">Chat unavailable</div>
      </div>
    )
  }

  return (
    <div className="ts-card flex h-[520px] flex-col rounded-2xl border border-white/10 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="text-sm font-semibold text-white">Live chat</div>
          {wsConnected ? (
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
              Live
            </span>
          ) : (
            <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200/90">
              Polling
            </span>
          )}
        </div>
        {!isLive && (
          <span className="rounded bg-white/10 px-2 py-0.5 text-xs text-white/70">
            Ended
          </span>
        )}
      </div>

      {pinned ? (
        <div className="mb-2 flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2">
          <FaThumbtack className="mt-0.5 shrink-0 text-amber-300" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold text-amber-200/90">Pinned</div>
            <div className="text-sm text-white">{pinned.message}</div>
          </div>
          {isModerator ? (
            <button
              type="button"
              onClick={() => void moderate("unpin", pinned.id)}
              className="shrink-0 text-[10px] font-semibold text-amber-200/80 underline hover:text-white"
            >
              Unpin
            </button>
          ) : null}
        </div>
      ) : null}

      <div
        ref={scrollRef}
        className="flex-1 space-y-2 overflow-y-auto pr-1 ts-scrollbar"
      >
        {lastMessages.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-sm text-white/50">
            No messages yet. Say hi!
          </div>
        ) : (
          lastMessages.map((m, i) => (
            <div
              key={`${m?.id ?? "msg"}-${i}`}
              className="group rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-[10px] font-semibold text-white/60">
                  {(m?.userId ?? "").slice(0, 12)}…
                </div>
                {isModerator ? (
                  <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                    <button
                      type="button"
                      title="Pin"
                      onClick={() => void moderate("pin", m.id)}
                      className="rounded p-1 text-amber-300/90 hover:bg-white/10 ts-focus-ring"
                    >
                      <FaThumbtack className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => void moderate("delete", m.id)}
                      className="rounded p-1 text-red-300/90 hover:bg-white/10 ts-focus-ring"
                    >
                      <FaTrash className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}
              </div>
              <div className="text-sm text-white/90">{m?.message ?? ""}</div>
            </div>
          ))
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void send()
          }}
          placeholder={isLive ? "Say something nice…" : "Live has ended"}
          disabled={!isLive || !userId}
          className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none disabled:opacity-50"
        />
        <button
          onClick={() => void send()}
          disabled={!isLive || !userId || posting || !draft.trim()}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ts-accent)] text-white transition hover:opacity-90 disabled:opacity-50 ts-focus-ring"
          aria-label="Send"
        >
          <FaPaperPlane className="text-[13px]" />
        </button>
      </div>
    </div>
  )
}
