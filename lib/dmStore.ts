/**
 * DM request and unlock store.
 * First message request = FREE. Chat unlock = 500 coins.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DM_REQUESTS_JSON = path.join(process.cwd(), "data", "dm-requests.json")
const DM_UNLOCKS_JSON = path.join(process.cwd(), "data", "dm-unlocks.json")

type KeySet = Record<string, Record<string, true>>

async function loadRequests(): Promise<KeySet> {
  const parsed = await safeRead<KeySet>(DM_REQUESTS_JSON, {})
  return parsed && typeof parsed === "object" ? parsed : {}
}

async function saveRequests(data: KeySet): Promise<void> {
  await safeWrite(DM_REQUESTS_JSON, data)
}

async function loadUnlocks(): Promise<KeySet> {
  const parsed = await safeRead<KeySet>(DM_UNLOCKS_JSON, {})
  return parsed && typeof parsed === "object" ? parsed : {}
}

async function saveUnlocks(data: KeySet): Promise<void> {
  await safeWrite(DM_UNLOCKS_JSON, data)
}

/** Key: fromUserId -> toUserId (creator) */
function key(from: string, to: string) {
  return `${from}:${to}`
}

export async function hasRequestedDM(fromUserId: string, toUserId: string): Promise<boolean> {
  const data = await loadRequests()
  return Boolean(data[fromUserId]?.[toUserId])
}

export async function setRequestedDM(fromUserId: string, toUserId: string): Promise<void> {
  const data = await loadRequests()
  if (!data[fromUserId]) data[fromUserId] = {}
  data[fromUserId][toUserId] = true
  await saveRequests(data)
}

export async function hasUnlockedDM(fromUserId: string, toUserId: string): Promise<boolean> {
  const data = await loadUnlocks()
  return Boolean(data[fromUserId]?.[toUserId])
}

export async function setUnlockedDM(fromUserId: string, toUserId: string): Promise<void> {
  const data = await loadUnlocks()
  if (!data[fromUserId]) data[fromUserId] = {}
  data[fromUserId][toUserId] = true
  await saveUnlocks(data)
}
