/**
 * WebSocket server for real-time battle sync.
 * Attach to Node HTTP server via attachBattleWebSocketServer (see server.ts).
 */

import type { Server } from "http"
import { parse } from "url"
import { WebSocketServer, WebSocket } from "ws"
import {
  applyGiftBattle,
  applyPaidVotes,
  applySupport,
  getBattle,
  tickBattleLifecycle,
} from "@/lib/battleStore"
import { consumeCoinActionRate } from "@/lib/coinRateLimiter"
import { invalidateWalletCache } from "@/lib/walletCache"
import { allowWsMessage } from "@/lib/wsRateLimiter"
import { verifyWsToken } from "@/lib/auth/jwtTokens"

const WS_PATH = "/ws/battle"

/** Rooms: battleId → connected sockets */
const rooms = new Map<string, Set<WebSocket>>()
const socketMeta = new WeakMap<WebSocket, { userId: string; battleId: string | null }>()

/** Debounced broadcast of score/battle snapshot (1.5s batch) */
const pendingBroadcast = new Map<string, ReturnType<typeof setTimeout>>()

const BATCH_MS = 1500

function broadcastJson(battleId: string, msg: Record<string, unknown>): void {
  const set = rooms.get(battleId)
  if (!set) return
  const payload = JSON.stringify(msg)
  for (const ws of set) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload)
  }
}

function addToRoom(battleId: string, ws: WebSocket): void {
  let set = rooms.get(battleId)
  if (!set) {
    set = new Set()
    rooms.set(battleId, set)
  }
  set.add(ws)
}

function removeFromRoom(battleId: string, ws: WebSocket): void {
  const set = rooms.get(battleId)
  if (!set) return
  set.delete(ws)
  if (set.size === 0) rooms.delete(battleId)
}

function leaveAllRooms(ws: WebSocket): void {
  const meta = socketMeta.get(ws)
  if (!meta?.battleId) return
  removeFromRoom(meta.battleId, ws)
  meta.battleId = null
}

function scheduleBattleBroadcast(battleId: string): void {
  const existing = pendingBroadcast.get(battleId)
  if (existing) clearTimeout(existing)
  const t = setTimeout(() => {
    pendingBroadcast.delete(battleId)
    void (async () => {
      const b = await tickBattleLifecycle(battleId)
      const fresh = b ?? (await getBattle(battleId))
      if (!fresh) return
      broadcastJson(battleId, { type: "battle_update", battle: fresh })
      broadcastJson(battleId, {
        type: "score_update",
        scores: { A: fresh.scores.sideA, B: fresh.scores.sideB },
      })
      if (fresh.status === "ended") {
        broadcastJson(battleId, { type: "battle_end", battle: fresh })
      }
    })()
  }, BATCH_MS)
  pendingBroadcast.set(battleId, t)
}

function wsSend(ws: WebSocket, msg: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
}

let wssInstance: WebSocketServer | null = null

export function attachBattleWebSocketServer(server: Server): void {
  const wss = new WebSocketServer({ noServer: true })
  wssInstance = wss

  server.on("upgrade", (request, socket, head) => {
    const pathname = parse(request.url ?? "", true).pathname ?? ""
    if (pathname !== WS_PATH) return
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit("connection", ws, request)
    })
  })

  wss.on("connection", (ws, request) => {
    void (async () => {
      const q = parse(request.url ?? "", true).query
      const tokenRaw = typeof q.token === "string" ? q.token.trim() : ""
      const userId = tokenRaw ? await verifyWsToken(tokenRaw) : null
      if (!userId) {
        wsSend(ws, { type: "error", error: "invalid_token" })
        ws.close()
        return
      }
      socketMeta.set(ws, { userId, battleId: null })

      ws.on("message", (data) => {
        void handleMessage(ws, data.toString())
      })

      ws.on("close", () => {
        leaveAllRooms(ws)
        socketMeta.delete(ws)
      })

      ws.on("error", () => {
        leaveAllRooms(ws)
      })

      wsSend(ws, { type: "connected" })
    })()
  })

  setInterval(() => {
    for (const [battleId, set] of rooms.entries()) {
      if (set.size === 0) continue
      broadcastJson(battleId, { type: "viewer_count", count: set.size })
    }
  }, 5000)
}

/** Graceful shutdown: close all WebSocket connections. */
export function closeBattleWebSocketServer(): void {
  if (wssInstance) {
    wssInstance.close()
    wssInstance = null
  }
  rooms.clear()
}

async function handleMessage(ws: WebSocket, raw: string): Promise<void> {
  const meta = socketMeta.get(ws)
  if (!meta) return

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

  switch (type) {
    case "join_battle": {
      const battleId = String(parsed.battleId ?? "").trim()
      if (!battleId) {
        wsSend(ws, { type: "error", error: "missing_battleId" })
        return
      }
      const exists = await getBattle(battleId)
      if (!exists) {
        wsSend(ws, { type: "error", error: "not_found" })
        return
      }
      if (meta.battleId) removeFromRoom(meta.battleId, ws)
      addToRoom(battleId, ws)
      meta.battleId = battleId
      const b = await tickBattleLifecycle(battleId)
      const fresh = b ?? (await getBattle(battleId))
      if (fresh) wsSend(ws, { type: "battle_update", battle: fresh })
      wsSend(ws, { type: "viewer_count", count: rooms.get(battleId)?.size ?? 0 })
      return
    }

    case "leave_battle": {
      if (meta.battleId) removeFromRoom(meta.battleId, ws)
      meta.battleId = null
      wsSend(ws, { type: "left_battle" })
      return
    }

    case "send_support": {
      const battleId = meta.battleId
      if (!battleId) {
        wsSend(ws, { type: "error", error: "join_first" })
        return
      }
      const side = String(parsed.side ?? "a").toLowerCase() === "b" ? "b" : "a"
      const coins = Math.floor(Number(parsed.coins) || 0)
      if (coins < 1) {
        wsSend(ws, { type: "error", error: "invalid_coins" })
        return
      }
      const rate = await consumeCoinActionRate(meta.userId)
      if (!rate.allowed) {
        wsSend(ws, { type: "error", error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds })
        return
      }
      const res = await applySupport(battleId, meta.userId, side, coins)
      if (!res.ok) {
        wsSend(ws, { type: "error", error: res.error })
        return
      }
      invalidateWalletCache(meta.userId)
      scheduleBattleBroadcast(battleId)
      return
    }

    case "send_gift": {
      const battleId = meta.battleId
      if (!battleId) {
        wsSend(ws, { type: "error", error: "join_first" })
        return
      }
      const side = String(parsed.side ?? "a").toLowerCase() === "b" ? "b" : "a"
      const rate = await consumeCoinActionRate(meta.userId)
      if (!rate.allowed) {
        wsSend(ws, { type: "error", error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds })
        return
      }
      const res = await applyGiftBattle(battleId, meta.userId, side)
      if (!res.ok) {
        wsSend(ws, { type: "error", error: res.error })
        return
      }
      invalidateWalletCache(meta.userId)
      broadcastJson(battleId, {
        type: "new_gift",
        gift: { side, fromUserId: meta.userId },
      })
      scheduleBattleBroadcast(battleId)
      return
    }

    case "vote": {
      const battleId = meta.battleId
      if (!battleId) {
        wsSend(ws, { type: "error", error: "join_first" })
        return
      }
      const side = String(parsed.side ?? "a").toLowerCase() === "b" ? "b" : "a"
      const packs = Math.max(1, Math.floor(Number(parsed.packs) || 1))
      const rate = await consumeCoinActionRate(meta.userId)
      if (!rate.allowed) {
        wsSend(ws, { type: "error", error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds })
        return
      }
      const res = await applyPaidVotes(battleId, meta.userId, side, packs)
      if (!res.ok) {
        wsSend(ws, { type: "error", error: res.error })
        return
      }
      invalidateWalletCache(meta.userId)
      broadcastJson(battleId, {
        type: "new_vote",
        vote: { side, packs, fromUserId: meta.userId },
      })
      scheduleBattleBroadcast(battleId)
      return
    }

    default:
      wsSend(ws, { type: "error", error: "unknown_type" })
  }
}

export function broadcastToRoom(battleId: string, data: Record<string, unknown>): void {
  broadcastJson(battleId, data)
}

/** Call after REST mutations so WebSocket subscribers receive batched updates. */
export function notifyBattleChange(battleId: string): void {
  scheduleBattleBroadcast(battleId)
}
