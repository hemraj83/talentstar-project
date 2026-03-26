/**
 * WebSocket server for live streams: real-time chat, viewer counts, gifts, pins.
 * Path: /ws/live?liveId=&userId=
 * Attach via attachLiveWebSocketServer (see server.ts).
 */

import type { Server } from "http"
import { parse } from "url"
import { WebSocketServer, WebSocket } from "ws"
import { getSession } from "@/lib/liveStore"
import { addMessage, type ChatMessage } from "@/lib/liveChatStore"
import { getPinnedMessageId } from "@/lib/liveChatMetaStore"
import { canSendMessage, recordMessageSent } from "@/lib/liveChatRateLimiter"
import { evaluateChatSafety, logGuardianActivity } from "@/lib/guardianControlStore"
import { allowWsMessage } from "@/lib/wsRateLimiter"

export const LIVE_WS_PATH = "/ws/live"

const liveRooms = new Map<string, Set<WebSocket>>()
const socketMeta = new WeakMap<WebSocket, { userId: string; liveId: string | null }>()

let wssLive: WebSocketServer | null = null

function wsSend(ws: WebSocket, msg: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
}

export function broadcastLiveEvent(liveId: string, data: Record<string, unknown>): void {
  const set = liveRooms.get(liveId)
  if (!set || !wssLive) return
  const payload = JSON.stringify(data)
  for (const ws of set) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload)
  }
}

function addToRoom(liveId: string, ws: WebSocket): void {
  let set = liveRooms.get(liveId)
  if (!set) {
    set = new Set()
    liveRooms.set(liveId, set)
  }
  set.add(ws)
}

function removeFromRoom(liveId: string, ws: WebSocket): void {
  const set = liveRooms.get(liveId)
  if (!set) return
  set.delete(ws)
  if (set.size === 0) liveRooms.delete(liveId)
}

function leaveRoom(ws: WebSocket): void {
  const meta = socketMeta.get(ws)
  if (!meta?.liveId) return
  removeFromRoom(meta.liveId, ws)
  meta.liveId = null
}

function safeUserId(raw: string | undefined): string | null {
  const u = String(raw ?? "").trim()
  if (u.length < 4 || u.length > 200) return null
  return u
}

function safeLiveId(raw: string | undefined): string | null {
  const id = String(raw ?? "").trim()
  if (id.length < 4 || id.length > 200) return null
  return id
}

export function attachLiveWebSocketServer(server: Server): void {
  const wss = new WebSocketServer({ noServer: true })
  wssLive = wss

  server.on("upgrade", (request, socket, head) => {
    const pathname = parse(request.url ?? "", true).pathname ?? ""
    if (pathname !== LIVE_WS_PATH) return
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request)
    })
  })

  wss.on("connection", async (ws, request) => {
    const q = parse(request.url ?? "", true).query
    const userId = safeUserId(typeof q.userId === "string" ? q.userId : undefined)
    const liveId = safeLiveId(typeof q.liveId === "string" ? q.liveId : undefined)

    if (!userId || !liveId) {
      wsSend(ws, { type: "error", error: "invalid_params" })
      ws.close()
      return
    }

    const session = await getSession(liveId)
    if (!session || !session.isLive) {
      wsSend(ws, { type: "error", error: "session_not_found" })
      ws.close()
      return
    }

    socketMeta.set(ws, { userId, liveId })
    addToRoom(liveId, ws)

    const pinnedId = await getPinnedMessageId(liveId)
    wsSend(ws, {
      type: "connected",
      liveId,
      viewerCount: session.viewerCount,
      pinnedMessageId: pinnedId,
    })

    ws.on("message", (data) => {
      void handleMessage(ws, data.toString())
    })

    ws.on("close", () => {
      leaveRoom(ws)
      socketMeta.delete(ws)
    })

    ws.on("error", () => {
      leaveRoom(ws)
    })
  })
}

export function closeLiveWebSocketServer(): void {
  if (wssLive) {
    wssLive.close()
    wssLive = null
  }
  liveRooms.clear()
}

async function handleMessage(ws: WebSocket, raw: string): Promise<void> {
  const meta = socketMeta.get(ws)
  if (!meta?.liveId) return

  if (!allowWsMessage(meta.userId)) {
    wsSend(ws, { type: "error", error: "ws_rate_limited" })
    return
  }

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>
  } catch {
    return
  }

  const type = String(parsed.type ?? "")

  if (type === "ping") {
    wsSend(ws, { type: "pong", t: Date.now() })
    return
  }

  if (type !== "send_chat") return

  const liveId = meta.liveId
  const message = typeof parsed.message === "string" ? parsed.message.trim().slice(0, 200) : ""
  if (!message) {
    wsSend(ws, { type: "error", error: "empty_message" })
    return
  }

  const rate = canSendMessage(meta.userId)
  if (!rate.allowed) {
    wsSend(ws, { type: "error", error: "slow_down" })
    return
  }

  const session = await getSession(liveId)
  if (!session?.isLive) {
    wsSend(ws, { type: "error", error: "ended" })
    return
  }

  const safety = await evaluateChatSafety({
    userId: meta.userId,
    message,
    channel: "live_chat",
  })
  if (safety.blocked) {
    wsSend(ws, { type: "error", error: safety.reason ?? "blocked" })
    return
  }

  const msg: ChatMessage = await addMessage(liveId, meta.userId, message)
  recordMessageSent(meta.userId)
  logGuardianActivity({
    userId: meta.userId,
    type: "live_chat_message",
    severity: "low",
    detail: liveId,
  }).catch(() => {})

  broadcastLiveEvent(liveId, { type: "chat_message", message: msg })
}
