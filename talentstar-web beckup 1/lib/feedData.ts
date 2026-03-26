/**
 * Data layer — SWR / React Query ready.
 * Client-side fetch helpers for feed surfaces (cache headers respected).
 */
import type { TalentVideo } from "@/lib/types"

const json = async <T>(res: Response): Promise<T> => {
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json() as Promise<T>
}

export async function fetchVideos(params?: {
  limit?: number
  category?: string
  origin?: string
}): Promise<{ videos: TalentVideo[] }> {
  const q = new URLSearchParams()
  if (params?.limit) q.set("limit", String(params.limit))
  if (params?.category) q.set("category", params.category)
  if (params?.origin) q.set("origin", params.origin)
  const res = await fetch(`/api/videos?${q.toString()}`, {
    credentials: "same-origin",
  })
  return json(res)
}

export async function fetchTrending(params?: { limit?: number }): Promise<TalentVideo[]> {
  const q = new URLSearchParams()
  if (params?.limit) q.set("limit", String(params.limit))
  const res = await fetch(`/api/trending-feed?${q.toString()}`, {
    credentials: "same-origin",
  })
  const data = await json<{ videos?: TalentVideo[] }>(res)
  return data.videos ?? []
}

export async function fetchLive(): Promise<{ sessions: unknown[] }> {
  const res = await fetch("/api/live/list", { cache: "no-store" })
  return json(res)
}
