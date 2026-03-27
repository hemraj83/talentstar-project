/**
 * Ensures only one hover preview plays at a time (global mutex).
 */

const pauses = new Map<string, () => void>()

export function registerHoverPreview(id: string, pause: () => void): () => void {
  pauses.set(id, pause)
  return () => {
    pauses.delete(id)
  }
}

/** Pause every registered preview except `activeId`, then the caller may play. */
export function activateHoverPreviewExclusive(activeId: string): void {
  for (const [id, pause] of pauses) {
    if (id !== activeId) pause()
  }
}
