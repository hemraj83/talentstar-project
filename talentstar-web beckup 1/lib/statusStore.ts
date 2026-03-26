import path from "path"
import type { TalentStatus, StatusCategoryTag, StatusType } from "@/lib/statusTypes"
import { safeRead, safeWrite } from "@/lib/safeJson"
import { creators } from "@/data/videos"

const STATUS_JSON = path.join(process.cwd(), "data", "statuses.json")
const STATUS_TTL_MS = 24 * 60 * 60 * 1000

function emptyList(): TalentStatus[] {
  return []
}

async function loadStatuses(): Promise<TalentStatus[]> {
  const parsed = await safeRead<{ statuses?: TalentStatus[] }>(STATUS_JSON, { statuses: [] })
  const list = parsed?.statuses
  return Array.isArray(list) ? list : emptyList()
}

async function saveStatuses(statuses: TalentStatus[]): Promise<void> {
  await safeWrite(STATUS_JSON, { version: 1, statuses })
}

function nowISO(): string {
  return new Date().toISOString()
}

function makeId() {
  return `st_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

function isActive(s: TalentStatus, now = Date.now()) {
  const exp = Date.parse(s.expiresAt)
  return Number.isFinite(exp) ? exp > now : false
}

export function parseStatusType(mimeOrName: string): StatusType {
  const v = (mimeOrName || "").toLowerCase()
  if (v.startsWith("video/") || v.endsWith(".mp4") || v.endsWith(".webm") || v.endsWith(".mov")) return "video"
  return "image"
}

export function parseCategoryTag(value: unknown): StatusCategoryTag | null {
  if (typeof value !== "string") return null
  const all: StatusCategoryTag[] = ["practice", "teaser", "live", "daily"]
  return all.includes(value as StatusCategoryTag) ? (value as StatusCategoryTag) : null
}

export async function createStatus(input: {
  userId: string
  mediaUrl: string
  type: StatusType
  caption: string
  categoryTag: StatusCategoryTag
}): Promise<TalentStatus> {
  const createdAt = nowISO()
  const expiresAt = new Date(Date.now() + STATUS_TTL_MS).toISOString()
  const next: TalentStatus = {
    id: makeId(),
    userId: input.userId,
    mediaUrl: input.mediaUrl,
    type: input.type,
    caption: input.caption,
    categoryTag: input.categoryTag,
    createdAt,
    expiresAt,
    viewsCount: 0,
    seenBy: [],
  }

  const statuses = await loadStatuses()
  statuses.unshift(next)
  await saveStatuses(statuses)
  return next
}

export async function cleanupExpiredStatuses(): Promise<{ removed: number; remaining: number }> {
  const statuses = await loadStatuses()
  const now = Date.now()
  const remaining = statuses.filter((s) => isActive(s, now))
  const removed = statuses.length - remaining.length
  if (removed > 0) await saveStatuses(remaining)
  return { removed, remaining: remaining.length }
}

export async function getActiveStatuses(params?: { viewerUserId?: string | null }) {
  // Lazy cleanup to keep store small.
  await cleanupExpiredStatuses()

  const statuses = await loadStatuses()
  const active = statuses.filter((s) => isActive(s))

  const viewerUserId = params?.viewerUserId ?? null
  const creatorsById = new Map(creators.map((c) => [c.id, c]))

  return active
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((s) => {
      const creator = creatorsById.get(s.userId)
      return {
        ...s,
        creator: creator
          ? {
              handle: creator.handle,
              displayName: creator.displayName,
              avatarUrl: creator.avatarUrl,
            }
          : {
              handle: "creator",
              displayName: "Creator",
              avatarUrl: "/avatars/placeholder.svg",
            },
        seen: viewerUserId ? s.seenBy.includes(viewerUserId) : false,
      }
    })
}

export async function viewStatusOnce({
  statusId,
  viewerUserId,
}: {
  statusId: string
  viewerUserId: string
}): Promise<{ viewed: boolean; viewsCount: number }> {
  const statuses = await loadStatuses()
  const idx = statuses.findIndex((s) => s.id === statusId)
  if (idx < 0) return { viewed: false, viewsCount: 0 }

  const status = statuses[idx]
  if (!isActive(status)) return { viewed: false, viewsCount: status.viewsCount }

  const already = status.seenBy.includes(viewerUserId)
  if (already) {
    return { viewed: true, viewsCount: status.viewsCount }
  }

  status.seenBy.push(viewerUserId)
  status.viewsCount += 1
  statuses[idx] = status
  await saveStatuses(statuses)
  return { viewed: true, viewsCount: status.viewsCount }
}

