/**
 * TalentStar custom HTTP server with WebSocket upgrade for /ws/battle.
 * Run: npm run dev (uses this) | npm run dev:next for Next.js only.
 *
 * Features:
 * - Graceful shutdown (SIGTERM/SIGINT)
 * - Structured error handling
 * - WebSocket heartbeat for battle sync
 */

import http from "node:http"
import { parse } from "node:url"
import next from "next"
import { attachBattleWebSocketServer, closeBattleWebSocketServer } from "@/lib/wsServer"
import { attachLiveWebSocketServer, closeLiveWebSocketServer } from "@/lib/liveWsServer"
import { logInfo, logError } from "@/lib/logger"

const dev = process.env.NODE_ENV !== "production"
const port = Number(process.env.PORT) || 3000
const hostname = process.env.HOSTNAME || "0.0.0.0"

const app = next({ dev })
const handle = app.getRequestHandler()

let server: http.Server | null = null

function onRequestError(err: unknown, _req: http.IncomingMessage, res: http.ServerResponse): void {
  logError(err, { category: "api", route: "server", message: "Request handler error" })
  if (!res.headersSent) {
    res.statusCode = 500
    res.setHeader("Content-Type", "application/json")
    res.end(JSON.stringify({ error: "Internal Server Error" }))
  }
}

async function start(): Promise<void> {
  await app.prepare()

  server = http.createServer((req, res) => {
    try {
      const parsedUrl = parse(req.url ?? "", true)
      void handle(req, res, parsedUrl)
    } catch (e) {
      onRequestError(e, req, res)
    }
  })

  server.on("error", (err) => {
    logError(err, { category: "api", route: "server", message: "HTTP server error" })
  })

  attachBattleWebSocketServer(server)
  attachLiveWebSocketServer(server)

  server.listen(port, hostname, () => {
    const host = hostname === "0.0.0.0" ? "localhost" : hostname
    const url = `http://${host}:${port}`
    logInfo(`Ready on ${url} (WebSocket: /ws/battle, /ws/live)`, {
      category: "general",
      port,
      hostname,
      env: process.env.NODE_ENV ?? "development",
    })
    console.log(`> TalentStar ready on ${url} (WS: /ws/battle, /ws/live)`)
  })
}

function gracefulShutdown(signal: string): void {
  logInfo(`Received ${signal}, shutting down gracefully`, { category: "general" })
  if (server) {
    server.close(() => {
      closeBattleWebSocketServer()
      closeLiveWebSocketServer()
      logInfo("Server closed", { category: "general" })
      process.exit(0)
    })
    setTimeout(() => process.exit(1), 10_000)
  } else {
    process.exit(0)
  }
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"))
process.on("SIGINT", () => gracefulShutdown("SIGINT"))

start().catch((err) => {
  logError(err, { category: "general", message: "Server startup failed" })
  process.exit(1)
})
