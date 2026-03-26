import type { Creator, TalentVideo } from "@/lib/types"

/** +20% visibility in For You & trending when content qualifies. */
export const DISCOVERY_BOOST_MULTIPLIER = 1.2

/**
 * Applies once if the video or creator qualifies for Inspiring or Limitless discovery programs.
 */
export function discoveryBoostMultiplier(v: TalentVideo, creator?: Creator | null): number {
  const inspiring =
    v.category === "inspiring" || Boolean(creator?.isInspiring)
  const limitless =
    v.category === "limitless" || Boolean(creator?.isLimitlessTalent)
  if (inspiring || limitless) return DISCOVERY_BOOST_MULTIPLIER
  return 1
}
