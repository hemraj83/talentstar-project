/**
 * Unique IDs for optimistic UI and idempotency keys (no Math.random).
 * Uses Web Crypto — call from event handlers / effects / async callbacks only.
 */
export function createClientId(prefix?: string): string {
  let u: string
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    u = crypto.randomUUID()
  } else if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const b = new Uint8Array(16)
    crypto.getRandomValues(b)
    u = [...b].map((x) => x.toString(16).padStart(2, "0")).join("")
  } else {
    throw new Error("Web Crypto API unavailable for createClientId")
  }
  return prefix ? `${prefix}_${u}` : u
}
