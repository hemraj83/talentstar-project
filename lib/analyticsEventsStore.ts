import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

export type AnalyticsEventType = "view" | "like" | "comment" | "share"

export type AnalyticsEvent = {
  /** unix ms */
  t: number
  type: AnalyticsEventType
  videoId: string
}

type AnalyticsEventsFile = {
  version: 1
  events: AnalyticsEvent[]
}

const EVENTS_JSON = path.join(process.cwd(), "data", "analytics-events.json")
const PRUNE_DAYS = 45

let dailyCache:
  | {
      expiresAt: number
      days: number
      result: Awaited<ReturnType<typeof getDailyCounts>>
    }
  | null = null

function emptyFile(): AnalyticsEventsFile {
  return { version: 1, events: [] }
}

async function loadEventsFile(): Promise<AnalyticsEventsFile> {
  const parsed = await safeRead<AnalyticsEventsFile>(EVENTS_JSON, emptyFile())
  return parsed && parsed.version === 1 && Array.isArray(parsed.events) ? parsed : emptyFile()
}

async function saveEventsFile(file: AnalyticsEventsFile): Promise<void> {
  await safeWrite(EVENTS_JSON, file)
}

function dayKeyUTC(t: number): string {
  // UTC date for stable bucketing across environments.
  return new Date(t).toISOString().slice(0, 10)
}

export function invalidateAnalyticsCache() {
  dailyCache = null
}

export async function recordAnalyticsEvent(event: Omit<AnalyticsEvent, "t"> & { t?: number }) {
  const t = typeof event.t === "number" ? event.t : Date.now()
  const next: AnalyticsEvent = { t, type: event.type, videoId: event.videoId }

  const file = await loadEventsFile()
  file.events.push(next)

  const cutoff = Date.now() - PRUNE_DAYS * 24 * 60 * 60 * 1000
  if (file.events.length > 5000) {
    file.events = file.events.filter((e) => e.t >= cutoff)
  } else {
    // For small files still prune occasionally.
    file.events = file.events.filter((e) => e.t >= cutoff)
  }

  await saveEventsFile(file)
  invalidateAnalyticsCache()
}

export async function getEventsSinceDays(days: number): Promise<AnalyticsEvent[]> {
  const since = Date.now() - days * 24 * 60 * 60 * 1000
  const file = await loadEventsFile()
  return file.events.filter((e) => e.t >= since)
}

export async function getDailyCounts(days: number): Promise<
  Array<{ date: string; views: number; likes: number; comments: number; shares: number }>
> {
  const safeDays = Math.max(1, Math.min(60, days))
  if (dailyCache && dailyCache.expiresAt > Date.now() && dailyCache.days === safeDays) {
    return dailyCache.result
  }

  const events = await getEventsSinceDays(safeDays)
  const daysMap = new Map<string, { views: number; likes: number; comments: number; shares: number }>()

  for (let i = safeDays - 1; i >= 0; i--) {
    const t = Date.now() - i * 24 * 60 * 60 * 1000
    daysMap.set(dayKeyUTC(t), { views: 0, likes: 0, comments: 0, shares: 0 })
  }

  for (const e of events) {
    const key = dayKeyUTC(e.t)
    const bucket = daysMap.get(key)
    if (!bucket) continue
    if (e.type === "view") bucket.views += 1
    if (e.type === "like") bucket.likes += 1
    if (e.type === "comment") bucket.comments += 1
    if (e.type === "share") bucket.shares += 1
  }

  const result = Array.from(daysMap.entries()).map(([date, counts]) => ({ date, ...counts }))

  dailyCache = {
    expiresAt: Date.now() + 15_000,
    days: safeDays,
    result,
  }
  return result
}

