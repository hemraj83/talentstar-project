/**
 * Revenue split for TalentStar.
 * Normal: With referral 70/10/20, Without 75/0/25
 * Academy: With referral 70/5/25, Without 75/0/25
 */

export type RevenueSplitResult = {
  creatorAmount: number
  referrerAmount: number
  platformAmount: number
}

export function getRevenueSplit(opts: {
  amount: number
  hasReferral: boolean
  isAcademy?: boolean
}): RevenueSplitResult {
  const { amount, hasReferral, isAcademy } = opts

  if (amount <= 0) {
    return { creatorAmount: 0, referrerAmount: 0, platformAmount: 0 }
  }

  if (isAcademy) {
    if (hasReferral) {
      const creatorAmount = Math.floor(amount * 0.7)
      const referrerAmount = Math.floor(amount * 0.05)
      const platformAmount = amount - creatorAmount - referrerAmount
      return { creatorAmount, referrerAmount, platformAmount }
    }
    const creatorAmount = Math.floor(amount * 0.75)
    return {
      creatorAmount,
      referrerAmount: 0,
      platformAmount: amount - creatorAmount,
    }
  }

  if (hasReferral) {
    const creatorAmount = Math.floor(amount * 0.7)
    const referrerAmount = Math.floor(amount * 0.1)
    const platformAmount = amount - creatorAmount - referrerAmount
    return { creatorAmount, referrerAmount, platformAmount }
  }

  const creatorAmount = Math.floor(amount * 0.75)
  return {
    creatorAmount,
    referrerAmount: 0,
    platformAmount: amount - creatorAmount,
  }
}

/** @deprecated Use getRevenueSplit instead */
export function getTipSplit(amount: number, hasReferral: boolean): { creator: number; referrer: number; platform: number } {
  const r = getRevenueSplit({ amount, hasReferral, isAcademy: false })
  return { creator: r.creatorAmount, referrer: r.referrerAmount, platform: r.platformAmount }
}
