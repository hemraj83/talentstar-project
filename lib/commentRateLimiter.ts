import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const RATE_JSON = path.join(process.cwd(), "data", "comment-rate.json")

type RateFile = {
  version: 1
  users: Record<
    string,
    {
      // timestamps (ms) of recent comment posts for this user+video key
      // key format: `${videoId}`
      byVideo: Record<string, number[]>
    }
  >
}

const LIMIT_COUNT = 5
const WINDOW_SEC = 60

function nowMs() {
  return Date.now()
}

function loadBlank(): RateFile {
  return { version: 1, users: {} }
}

async function loadRateFile(): Promise<RateFile> {
  const parsed = await safeRead<RateFile>(RATE_JSON, loadBlank())
  return parsed && parsed.version === 1 && typeof parsed.users === "object" ? parsed : loadBlank()
}

async function saveRateFile(file: RateFile): Promise<void> {
  await safeWrite(RATE_JSON, file)
}

function getRetryAfterMs(timestamps: number[], windowStartMs: number): number {
  // timestamps are already filtered >= windowStartMs
  // retry after when the oldest one falls out of the window.
  const oldest = timestamps[0] ?? nowMs()
  const retryAfterMs = oldest + WINDOW_SEC * 1000 - nowMs()
  return Math.max(0, Math.ceil(retryAfterMs))
}

export async function consumeCommentPostRate({
  userId,
  videoId,
}: {
  userId: string
  videoId: string
}): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const file = await loadRateFile()
  const user = file.users[userId] ?? { byVideo: {} }
  const byVideo = user.byVideo

  const key = videoId
  const list = byVideo[key] ?? []
  const cutoff = nowMs() - WINDOW_SEC * 1000
  const filtered = list.filter((t) => t >= cutoff).sort((a, b) => a - b)

  if (filtered.length >= LIMIT_COUNT) {
    const retryAfterMs = getRetryAfterMs(filtered, cutoff)
    return { allowed: false, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) }
  }

  filtered.push(nowMs())
  byVideo[key] = filtered
  file.users[userId] = user
  await saveRateFile(file)

  return { allowed: true }
}

