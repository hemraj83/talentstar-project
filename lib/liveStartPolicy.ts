import type { AuthContext } from "@/lib/auth/authContext"

function liveRelaxedChannelCheckEnabled(): boolean {
  /** Never allow mock-channel bypass in production builds (e.g. Vercel production). */
  if (process.env.NODE_ENV === "production") return false
  if (process.env.VERCEL_ENV === "production") return false
  return process.env.TALENTSTAR_LIVE_RELAXED_CHANNEL_CHECK === "true"
}

/**
 * Who may open a live session for a given `creatorId` (channel id).
 * - Admins: any channel
 * - `creatorId === auth.userId` (typical for upload-first channels using JWT subject as id)
 * - Non-production only: `TALENTSTAR_LIVE_RELAXED_CHANNEL_CHECK=true` lets any **creator**-role user start for any channel (ignored when NODE_ENV or VERCEL_ENV is production)
 */
export function canUserStartLiveForCreator(auth: AuthContext, creatorId: string): boolean {
  if (auth.role === "admin") return true
  if (creatorId.trim() === auth.userId) return true
  if (liveRelaxedChannelCheckEnabled() && auth.role === "creator") {
    return true
  }
  return false
}
