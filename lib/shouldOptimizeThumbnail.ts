/**
 * Hostnames allowed in `next.config.ts` `images.remotePatterns`.
 * Keep in sync when adding image domains.
 */
const NEXT_IMAGE_THUMB_HOSTS = new Set([
  "picsum.photos",
  "res.cloudinary.com",
  "imagedelivery.net",
  "firebasestorage.googleapis.com",
  "lh3.googleusercontent.com",
])

/** True when `next/image` can optimize this URL (same-origin path or configured remote). */
export function shouldOptimizeThumbnail(url: string): boolean {
  const u = url.trim()
  if (!u) return false
  if (u.startsWith("/")) return true
  if (!u.startsWith("https://")) return false
  try {
    const host = new URL(u).hostname.toLowerCase().replace(/^www\./, "")
    return NEXT_IMAGE_THUMB_HOSTS.has(host)
  } catch {
    return false
  }
}
