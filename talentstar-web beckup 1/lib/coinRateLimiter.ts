import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const RATE_JSON = path.join(process.cwd(), "data", "coin-rate.json")

type RateFile = {
  version: 1
  users: Record<string, number[]>
}

const LIMIT = 20
const WINDOW_SEC = 60

const DEFAULT_FILE: RateFile = { version: 1, users: {} }

async function load(): Promise<RateFile> {
  const parsed = await safeRead<RateFile>(RATE_JSON, DEFAULT_FILE)
  return parsed?.version === 1 && typeof parsed.users === "object" ? parsed : DEFAULT_FILE
}

async function save(file: RateFile): Promise<void> {
  await safeWrite(RATE_JSON, file)
}

export async function consumeCoinActionRate(userId: string): Promise<{
  allowed: boolean
  retryAfterSeconds?: number
}> {
  const file = await load()
  const now = Date.now()
  const cutoff = now - WINDOW_SEC * 1000
  const list = (file.users[userId] ?? []).filter((t) => t >= cutoff).sort((a, b) => a - b)

  if (list.length >= LIMIT) {
    const oldest = list[0] ?? now
    const retryAfter = Math.ceil((oldest + WINDOW_SEC * 1000 - now) / 1000)
    return { allowed: false, retryAfterSeconds: Math.max(0, retryAfter) }
  }

  list.push(now)
  file.users[userId] = list
  await save(file)
  return { allowed: true }
}
