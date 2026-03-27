import type { LiveSession } from "@/lib/liveStore"

export function canModerateLive(session: LiveSession | null, userId: string | null | undefined): boolean {
  const u = String(userId ?? "").trim()
  if (!session || !u) return false
  if (session.broadcasterUserId && session.broadcasterUserId === u) return true
  if (Array.isArray(session.moderatorUserIds) && session.moderatorUserIds.includes(u)) return true
  return false
}
