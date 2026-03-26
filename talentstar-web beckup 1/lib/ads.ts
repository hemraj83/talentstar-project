/**
 * Ad fetch engine – active ads, category matching, session diversity.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const ADS_JSON = path.join(process.cwd(), "data", "ads.json")
const CACHE_TTL_MS = 30_000

export type AdRecord = {
  id: string
  type: string
  title: string
  mediaUrl: string
  thumbnail: string
  redirectUrl: string
  category: string[]
  impressions: number
  clicks: number
  isActive: boolean
  createdAt: number
}

let adsCache: { expiresAt: number; ads: AdRecord[] } | null = null

async function loadAds(): Promise<AdRecord[]> {
  if (adsCache && Date.now() < adsCache.expiresAt) return adsCache.ads
  const ads = await readAdsRaw()
  adsCache = { expiresAt: Date.now() + CACHE_TTL_MS, ads }
  return ads
}

export function invalidateAdsCache(): void {
  adsCache = null
}

/** Get all active ads */
export async function getActiveAds(): Promise<AdRecord[]> {
  const ads = await loadAds()
  return ads.filter((a) => a.isActive)
}

/** Map TalentCategory to ad category strings for matching */
function categoryToAdCategories(category?: string): string[] {
  if (!category) return []
  const map: Record<string, string[]> = {
    singing: ["Music", "Singing"],
    dance: ["Dance"],
    acting: ["Acting"],
    comedy: ["Comedy"],
    magic: ["Magic"],
    yoga: ["Yoga", "Fitness"],
    voice: ["Music", "Singing", "Voice"],
    math: ["Education", "Math"],
    unique: ["Unique Skills"],
    inspiring: ["Community", "Inspiring Talent"],
    limitless: ["Limitless Talent", "Community"],
    live: ["Live"],
  }
  return map[category] ?? [category]
}

/** Multiple ads for homepage rotation (shuffled). */
export async function getAdsForFeatured(limit: number): Promise<AdRecord[]> {
  const ads = await getActiveAds()
  if (ads.length === 0) return []
  const shuffled = [...ads].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, Math.min(limit, ads.length))
}

/** Get one ad for feed slot. Prefer category match, fallback random. Exclude recentIds to avoid repetition. */
export async function getAdForFeed(
  category?: string,
  excludeIds: string[] = [],
): Promise<AdRecord | null> {
  const ads = await getActiveAds()
  if (ads.length === 0) return null

  const available = ads.filter((a) => !excludeIds.includes(a.id))
  const pool = available.length ? available : ads

  const targetCats = categoryToAdCategories(category)
  const matching = targetCats.length
    ? pool.filter((a) =>
        a.category.some((c) =>
          targetCats.some((t) => t.toLowerCase().includes(c.toLowerCase())),
        ),
      )
    : []

  const candidates = matching.length ? matching : pool
  const idx = Math.floor(Math.random() * candidates.length)
  return candidates[idx] ?? null
}

async function readAdsRaw(): Promise<AdRecord[]> {
  const parsed = await safeRead<AdRecord[]>(ADS_JSON, [])
  return Array.isArray(parsed) ? parsed : []
}

/** Increment impressions for an ad */
export async function incrementImpressions(adId: string): Promise<boolean> {
  const ads = await readAdsRaw()
  const ad = ads.find((a) => a.id === adId)
  if (!ad) return false

  ad.impressions += 1
  await safeWrite(ADS_JSON, ads)
  invalidateAdsCache()
  return true
}

/** Increment clicks for an ad */
export async function incrementClicks(adId: string): Promise<boolean> {
  const ads = await readAdsRaw()
  const ad = ads.find((a) => a.id === adId)
  if (!ad) return false

  ad.clicks += 1
  await safeWrite(ADS_JSON, ads)
  invalidateAdsCache()
  return true
}

/** Calculate CTR (clicks / impressions, or 0 if no impressions) */
export function getCTR(ad: AdRecord): number {
  if (ad.impressions <= 0) return 0
  return (ad.clicks / ad.impressions) * 100
}
