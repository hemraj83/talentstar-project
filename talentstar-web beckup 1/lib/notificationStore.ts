import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const NOTIFICATIONS_JSON = path.join(process.cwd(), "data", "notifications.json")

export type NotificationType =
  | "new_follower"
  | "new_video"
  | "like"
  | "comment"
  | "tip"
  | "unlock"
  | "dm_unlock"
  | "campaign_approved"
  | "submission_approved"
  | "submission_rejected"
  | "new_campaign"

export type Notification = {
  id: string
  userId: string
  type: NotificationType
  actorId: string
  videoId?: string | null
  read: boolean
  createdAt: string
}

export type NotificationStore = {
  version: number
  notifications: Notification[]
}

function emptyStore(): NotificationStore {
  return { version: 1, notifications: [] }
}

async function loadStore(): Promise<NotificationStore> {
  const parsed = await safeRead<NotificationStore>(NOTIFICATIONS_JSON, emptyStore())
  return parsed && parsed.version === 1 && Array.isArray(parsed.notifications) ? parsed : emptyStore()
}

async function saveStore(store: NotificationStore): Promise<void> {
  await safeWrite(NOTIFICATIONS_JSON, store)
}

function makeId(): string {
  return `n_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
}

const DEDUP_WINDOW_MS = 60_000
const MAX_PER_TYPE_PER_USER = 5

async function dedupCheck(
  store: NotificationStore,
  userId: string,
  type: NotificationType,
  actorId: string,
  videoId: string | null,
): Promise<boolean> {
  const cutoff = Date.now() - DEDUP_WINDOW_MS
  const recent = store.notifications.filter(
    (n) =>
      n.userId === userId &&
      n.type === type &&
      n.actorId === actorId &&
      (videoId == null ? n.videoId == null : n.videoId === videoId) &&
      Date.parse(n.createdAt) >= cutoff,
  )
  return recent.length < MAX_PER_TYPE_PER_USER
}

export async function createNotification(
  input: Omit<Notification, "id" | "read" | "createdAt">,
): Promise<Notification | null> {
  const store = await loadStore()
  const allowed = await dedupCheck(
    store,
    input.userId,
    input.type,
    input.actorId,
    input.videoId ?? null,
  )
  if (!allowed) return null

  const n: Notification = {
    ...input,
    id: makeId(),
    read: false,
    createdAt: new Date().toISOString(),
  }
  store.notifications.unshift(n)
  await saveStore(store)
  return n
}


export async function getNotifications(
  userId: string,
  options?: { limit?: number; offset?: number },
): Promise<Notification[]> {
  const store = await loadStore()
  const limit = options?.limit ?? 30
  const offset = options?.offset ?? 0
  const filtered = store.notifications.filter((n) => n.userId === userId)
  return filtered.slice(offset, offset + limit)
}

export async function getUnreadCount(userId: string): Promise<number> {
  const store = await loadStore()
  return store.notifications.filter((n) => n.userId === userId && !n.read).length
}

export async function markAsRead(notificationId: string): Promise<boolean> {
  const store = await loadStore()
  const n = store.notifications.find((x) => x.id === notificationId)
  if (!n) return false
  n.read = true
  await saveStore(store)
  return true
}

export async function markAllAsRead(userId: string): Promise<number> {
  const store = await loadStore()
  let count = 0
  for (const n of store.notifications) {
    if (n.userId === userId && !n.read) {
      n.read = true
      count++
    }
  }
  if (count > 0) await saveStore(store)
  return count
}
