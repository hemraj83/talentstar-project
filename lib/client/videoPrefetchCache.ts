import type { TalentVideo } from "@/lib/types"

const MAX = 5

export type VideoPrefetchEntry = {
  video: TalentVideo
  fetchedAt: number
}

const queue: { id: string; entry: VideoPrefetchEntry }[] = []

/** In-memory LRU (last 5) for hover-prefetched video payloads. */
export function putVideoPrefetch(id: string, video: TalentVideo): void {
  const idx = queue.findIndex((q) => q.id === id)
  if (idx >= 0) queue.splice(idx, 1)
  queue.unshift({
    id,
    entry: { video, fetchedAt: Date.now() },
  })
  while (queue.length > MAX) queue.pop()
}

export function getVideoPrefetch(id: string): VideoPrefetchEntry | null {
  return queue.find((q) => q.id === id)?.entry ?? null
}

export function peekPrefetchOrder(): string[] {
  return queue.map((q) => q.id)
}
