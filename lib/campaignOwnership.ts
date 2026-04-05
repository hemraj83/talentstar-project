import type { Campaign } from "@/lib/campaignStore"
import type { AuthContext } from "@/lib/auth/authContext"

/** Brand owner or platform admin may manage campaign lifecycle (approve/reject/review). */
export function canManageCampaign(campaign: Campaign, auth: AuthContext): boolean {
  if (auth.role === "admin") return true
  const owner = campaign.ownerUserId?.trim()
  if (owner && owner === auth.userId) return true
  return false
}
