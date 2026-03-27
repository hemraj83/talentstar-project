/**
 * Live chat messages. Limit last 50.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DATA_DIR = path.join(process.cwd(), "data")
const CHAT_JSON = path.join(DATA_DIR, "live-chat.json")

export type ChatMessage = {
  id: string
  userId: string
  message: string
  createdAt: string
  /** Soft-delete (moderation) */
  hidden?: boolean
}

type Store = Record<string, ChatMessage[]>

const MAX_MESSAGES_PER_LIVE = 50

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(CHAT_JSON, {})
  return parsed && typeof parsed === "object" ? parsed : {}
}

async function save(store: Store): Promise<void> {
  await safeWrite(CHAT_JSON, store)
}

function makeId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

export async function addMessage(
  liveId: string,
  userId: string,
  message: string,
): Promise<ChatMessage> {
  const store = await load()
  if (!store[liveId]) store[liveId] = []

  const msg: ChatMessage = {
    id: makeId(),
    userId,
    message: message.trim().slice(0, 200),
    createdAt: new Date().toISOString(),
  }
  store[liveId].push(msg)
  if (store[liveId].length > MAX_MESSAGES_PER_LIVE) {
    store[liveId] = store[liveId].slice(-MAX_MESSAGES_PER_LIVE)
  }
  await save(store)
  return msg
}

export async function hideMessage(liveId: string, messageId: string): Promise<boolean> {
  const store = await load()
  const list = store[liveId]
  if (!list) return false
  const i = list.findIndex((m) => m.id === messageId)
  if (i < 0) return false
  list[i] = { ...list[i], hidden: true }
  await save(store)
  return true
}

export async function getMessages(liveId: string, includeHidden = false): Promise<ChatMessage[]> {
  const store = await load()
  const list = store[liveId] ?? []
  if (includeHidden) return list
  return list.filter((m) => !m.hidden)
}
