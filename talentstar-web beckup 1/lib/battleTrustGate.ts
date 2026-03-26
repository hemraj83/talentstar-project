import { getTrustBreakdown } from "@/lib/trustScoreStore"
import { isMonetizationUnlocked, MONETIZATION_MIN_TRUST_SCORE } from "@/lib/trustScore"
import type { TalentVideo } from "@/lib/types"

/** Pro / Tournament require monetization-level trust (same bar as tips). */
export async function assertCanEnterPaidBattle(
  creatorId: string | null | undefined,
  allVideos: TalentVideo[],
): Promise<{ ok: true; trustScore: number } | { ok: false; error: string }> {
  if (!creatorId) {
    return { ok: false, error: "Link a creator profile to enter Pro or Tournament battles" }
  }
  const { trustScore } = await getTrustBreakdown(creatorId, allVideos)
  if (!isMonetizationUnlocked(trustScore)) {
    return {
      ok: false,
      error: `Trust score must be ≥ ${MONETIZATION_MIN_TRUST_SCORE} to enter paid battles (current: ${trustScore})`,
    }
  }
  return { ok: true, trustScore }
}
