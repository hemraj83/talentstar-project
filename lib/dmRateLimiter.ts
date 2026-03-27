import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const RATE_JSON = path.join(process.cwd(), "data", "dm-rate.json")

type RateFile = {
  version: 1
  requests: Record<string, number[]>
  unlocks: Record<string, number[]>
}

const REQUEST_LIMIT = 10
const UNLOCK_LIMIT = 5
const WINDOW_SEC = 60

const DEFAULT_FILE: RateFile = { version: 1, requests: {}, unlocks: {} }

async function load(): Promise<RateFile> {
  const parsed = await safeRead<RateFile>(RATE_JSON, DEFAULT_FILE)
  return parsed?.version === 1 && typeof parsed.requests === "object" ? parsed : DEFAULT_FILE
}

async function save(file: RateFile): Promise<void> {
  await safeWrite(RATE_JSON, file)
}

function filterWindow(list: number[], windowSec: number): number[] {
  const cutoff = Date.now() - windowSec * 1000
  return list.filter((t) => t >= cutoff).sort((a, b) => a - b)
}

export async function consumeDMRequestRate(userId: string): Promise<{
  allowed: boolean
  retryAfterSeconds?: number
}> {
  const file = await load()
  const now = Date.now()
  const list = filterWindow(file.requests[userId] ?? [], WINDOW_SEC)
  if (list.length >= REQUEST_LIMIT) {
    const oldest = list[0] ?? now
    const retryAfter = Math.ceil((oldest + WINDOW_SEC * 1000 - now) / 1000)
    return { allowed: false, retryAfterSeconds: Math.max(0, retryAfter) }
  }
  list.push(now)
  file.requests[userId] = list
  await save(file)
  return { allowed: true }
}

export async function consumeDMUnlockRate(userId: string): Promise<{
  allowed: boolean
  retryAfterSeconds?: number
}> {
  const file = await load()
  const now = Date.now()
  const list = filterWindow(file.unlocks[userId] ?? [], WINDOW_SEC)
  if (list.length >= UNLOCK_LIMIT) {
    const oldest = list[0] ?? now
    const retryAfter = Math.ceil((oldest + WINDOW_SEC * 1000 - now) / 1000)
    return { allowed: false, retryAfterSeconds: Math.max(0, retryAfter) }
  }
  list.push(now)
  file.unlocks[userId] = list
  await save(file)
  return { allowed: true }
}
