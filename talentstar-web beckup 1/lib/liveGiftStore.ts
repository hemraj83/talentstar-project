/**
 * Live gift events and gift definitions.
 */

import path from "path"
import { promises as fs } from "fs"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DATA_DIR = path.join(process.cwd(), "data")
const GIFTS_JSON = path.join(DATA_DIR, "gifts.json")
const LIVE_GIFTS_JSON = path.join(DATA_DIR, "live-gifts.json")

export type GiftDef = {
  id: string
  name: string
  emoji: string
  coins: number
}

export type GiftEvent = {
  id: string
  userId: string
  giftId: string
  amount: number
  createdAt: string
}

type LiveGiftsStore = Record<string, GiftEvent[]>

export async function getGifts(): Promise<GiftDef[]> {
  try {
    const raw = await fs.readFile(GIFTS_JSON, "utf-8")
    const parsed = JSON.parse(raw) as GiftDef[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export async function getGiftById(giftId: string): Promise<GiftDef | null> {
  const gifts = await getGifts()
  return gifts.find((g) => g.id === giftId) ?? null
}

async function loadLiveGifts(): Promise<LiveGiftsStore> {
  const parsed = await safeRead<LiveGiftsStore>(LIVE_GIFTS_JSON, {})
  return parsed && typeof parsed === "object" ? parsed : {}
}

async function saveLiveGifts(store: LiveGiftsStore): Promise<void> {
  await safeWrite(LIVE_GIFTS_JSON, store)
}

function makeId(): string {
  return `gift_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export async function addGiftEvent(
  liveId: string,
  userId: string,
  giftId: string,
  amount: number,
): Promise<GiftEvent> {
  const store = await loadLiveGifts()
  if (!store[liveId]) store[liveId] = []

  const evt: GiftEvent = {
    id: makeId(),
    userId,
    giftId,
    amount,
    createdAt: new Date().toISOString(),
  }
  store[liveId].push(evt)
  if (store[liveId].length > 100) {
    store[liveId] = store[liveId].slice(-100)
  }
  await saveLiveGifts(store)
  return evt
}

export async function getGiftEvents(liveId: string): Promise<GiftEvent[]> {
  const store = await loadLiveGifts()
  return store[liveId] ?? []
}
