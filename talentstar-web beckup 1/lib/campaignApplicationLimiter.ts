/**
 * Abuse prevention: limit applications per day (max 10).
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DATA_DIR = path.join(process.cwd(), "data")
const LIMITER_JSON = path.join(DATA_DIR, "campaign-application-limits.json")

type LimitRecord = { userId: string; date: string; count: number }
type Store = { version: number; records: LimitRecord[] }

const DEFAULT_STORE: Store = { version: 1, records: [] }

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(LIMITER_JSON, DEFAULT_STORE)
  return parsed?.version === 1 && Array.isArray(parsed.records) ? parsed : DEFAULT_STORE
}

async function save(store: Store): Promise<void> {
  await safeWrite(LIMITER_JSON, store)
}

const MAX_APPLICATIONS_PER_DAY = 10

export async function canApply(userId: string): Promise<{ allowed: boolean; remaining: number }> {
  const store = await load()
  const today = new Date().toISOString().slice(0, 10)
  const record = store.records.find((r) => r.userId === userId && r.date === today)
  const count = record?.count ?? 0
  const remaining = Math.max(0, MAX_APPLICATIONS_PER_DAY - count)
  return { allowed: count < MAX_APPLICATIONS_PER_DAY, remaining }
}

export async function recordApplication(userId: string): Promise<void> {
  const store = await load()
  const today = new Date().toISOString().slice(0, 10)
  const idx = store.records.findIndex((r) => r.userId === userId && r.date === today)
  if (idx >= 0) {
    store.records[idx].count += 1
  } else {
    store.records.push({ userId, date: today, count: 1 })
  }
  await save(store)
}
