/**
 * Pinned chat message per live session (one pin at a time).
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DATA_DIR = path.join(process.cwd(), "data")
const META_JSON = path.join(DATA_DIR, "live-chat-meta.json")

type Store = Record<string, { pinnedMessageId: string | null }>

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(META_JSON, {})
  return parsed && typeof parsed === "object" ? parsed : {}
}

async function save(store: Store): Promise<void> {
  await safeWrite(META_JSON, store)
}

export async function getPinnedMessageId(liveId: string): Promise<string | null> {
  const store = await load()
  return store[liveId]?.pinnedMessageId ?? null
}

export async function setPinnedMessageId(liveId: string, messageId: string | null): Promise<void> {
  const store = await load()
  if (!store[liveId]) store[liveId] = { pinnedMessageId: null }
  store[liveId].pinnedMessageId = messageId
  await save(store)
}
