import type { TalentVideo } from "@/lib/types"
import { diversifyByCreator, lightCategoryMix } from "@/lib/forYouFeed"

function hashToSeed(str: string): number {
  // Simple non-crypto hash -> 32bit seed.
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function makeLCG(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

function seededShuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Home feed order: latest + random, deterministic per seed.
 * - latest part comes first
 * - remaining part is deterministic shuffled
 * - we apply light diversity passes to reduce repetition
 */
export function buildHomeFeedOrder(videos: TalentVideo[], seed: string): TalentVideo[] {
  const sortedLatest = [...videos].sort(
    (a, b) => Date.parse(b.createdAtISO) - Date.parse(a.createdAtISO),
  )

  const total = sortedLatest.length
  if (total <= 1) return sortedLatest

  const latestCount = Math.max(1, Math.floor(total * 0.7))
  const latestPart = sortedLatest.slice(0, latestCount)
  const latestIds = new Set(latestPart.map((v) => v.id))
  const randomPool = videos.filter((v) => !latestIds.has(v.id))

  const rand = makeLCG(hashToSeed(seed))
  const randomPart = seededShuffle(randomPool, rand)

  const combined = [...latestPart, ...randomPart]
  return lightCategoryMix(diversifyByCreator(combined))
}

