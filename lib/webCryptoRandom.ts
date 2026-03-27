/**
 * Deterministic-free randomness via crypto.getRandomValues (no Math.random).
 * Use in event handlers, intervals, and effects — not during SSR render.
 */

function getCrypto(): Crypto | undefined {
  if (typeof globalThis !== "undefined" && globalThis.crypto) return globalThis.crypto
  return undefined
}

export function randomUint32(): number {
  const c = getCrypto()
  if (!c?.getRandomValues) throw new Error("crypto.getRandomValues unavailable")
  const b = new Uint32Array(1)
  c.getRandomValues(b)
  return b[0]!
}

/** Uniform integer in [0, max) */
export function randomIntBelow(max: number): number {
  if (max <= 0) return 0
  return randomUint32() % max
}

/** Uniform float in [0, 1) */
export function randomFloat01(): number {
  return randomUint32() / 0x1_0000_0000
}

/** Uniform float in [-halfSpan, halfSpan] */
export function randomFloatCentered(halfSpan: number): number {
  return (randomFloat01() * 2 - 1) * halfSpan
}
