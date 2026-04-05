export type TipSplit = { creator: number; referrer: number; platform: number }

/**
 * Star Coin tip split:
 * - With referrer: 70/10/20 (creator/referrer/platform)
 * - Without: 75/0/25 (creator/platform)
 *
 * Uses integer math and ensures the total equals `amount`.
 */
export function computeTipSplit(amount: number, hasReferrer: boolean): TipSplit {
  const a = Math.floor(Number(amount) || 0)
  if (a <= 0) return { creator: 0, referrer: 0, platform: 0 }

  if (hasReferrer) {
    const creator = Math.floor(a * 0.7)
    const referrer = Math.floor(a * 0.1)
    const platform = Math.max(0, a - creator - referrer)
    return { creator, referrer, platform }
  }

  const creator = Math.floor(a * 0.75)
  const platform = Math.max(0, a - creator)
  return { creator, referrer: 0, platform }
}

