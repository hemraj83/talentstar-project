import crypto from "crypto"

export type VideoDNA = {
  sha256: string
  simHash64Hex: string
  sampleHash: string
  byteLength: number
  durationBucket: number
}

export type DNACompareResult = {
  exactDuplicate: boolean
  modifiedDuplicate: boolean
  stolenPattern: boolean
  distanceBits: number
}

function toWordDigest(bytes: Buffer): number {
  const digest = crypto.createHash("sha256").update(bytes).digest()
  return digest.readUInt32BE(0)
}

function normalizeTitle(v: string): string[] {
  return v
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((x) => x.length >= 2)
}

function jaccard(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0
  const A = new Set(a)
  const B = new Set(b)
  let inter = 0
  for (const x of A) if (B.has(x)) inter++
  const union = A.size + B.size - inter
  return union > 0 ? inter / union : 0
}

function simHash64(buffer: Buffer): string {
  const size = 64
  const vec = new Array<number>(size).fill(0)
  const chunks = 96
  const step = Math.max(1, Math.floor(buffer.length / chunks))
  for (let i = 0; i < buffer.length; i += step) {
    const slice = buffer.subarray(i, Math.min(buffer.length, i + 256))
    const w = toWordDigest(slice)
    for (let bit = 0; bit < size; bit++) {
      const on = (w >>> (bit % 32)) & 1
      vec[bit] += on ? 1 : -1
    }
  }
  const bits = new Array<number>(size).fill(0)
  for (let bit = 0; bit < size; bit++) {
    bits[bit] = vec[bit] >= 0 ? 1 : 0
  }
  const outHex: string[] = []
  for (let i = 0; i < 16; i++) {
    const start = i * 4
    const nibble =
      (bits[start] << 3) |
      (bits[start + 1] << 2) |
      (bits[start + 2] << 1) |
      bits[start + 3]
    outHex.push(nibble.toString(16))
  }
  return outHex.join("")
}

function hammingHex64(aHex: string, bHex: string): number {
  const pop = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4]
  let count = 0
  const n = Math.min(aHex.length, bHex.length)
  for (let i = 0; i < n; i++) {
    const a = parseInt(aHex[i], 16)
    const b = parseInt(bHex[i], 16)
    count += pop[(a ^ b) & 0xf]
  }
  return count
}

export function buildVideoDNA(
  buffer: Buffer,
  durationSeconds: number | null | undefined,
): VideoDNA {
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex")
  const sampleStride = Math.max(1, Math.floor(buffer.length / 4096))
  const sampled = Buffer.alloc(Math.min(buffer.length, 4096))
  let idx = 0
  for (let i = 0; i < buffer.length && idx < sampled.length; i += sampleStride) {
    sampled[idx++] = buffer[i]
  }
  const sampleHash = crypto.createHash("sha1").update(sampled.subarray(0, idx)).digest("hex")
  const simHash64Hex = simHash64(buffer)
  const duration = Number.isFinite(durationSeconds) ? Number(durationSeconds) : 0
  const durationBucket = Math.max(0, Math.round(duration / 2))
  return {
    sha256,
    simHash64Hex,
    sampleHash,
    byteLength: buffer.length,
    durationBucket,
  }
}

export function compareDNA(
  incoming: VideoDNA,
  existing: VideoDNA,
  args?: { incomingTitle?: string; existingTitle?: string; sameCreator?: boolean },
): DNACompareResult {
  const distanceBits = hammingHex64(incoming.simHash64Hex, existing.simHash64Hex)
  const closeDuration = Math.abs(incoming.durationBucket - existing.durationBucket) <= 2
  const exactDuplicate = incoming.sha256 === existing.sha256 || incoming.sampleHash === existing.sampleHash
  const modifiedDuplicate = !exactDuplicate && closeDuration && distanceBits <= 8
  const titleSimilarity =
    args?.incomingTitle && args?.existingTitle
      ? jaccard(normalizeTitle(args.incomingTitle), normalizeTitle(args.existingTitle))
      : 0
  const stolenPattern = Boolean(
    !args?.sameCreator && (exactDuplicate || modifiedDuplicate || (titleSimilarity > 0.8 && distanceBits <= 16)),
  )
  return { exactDuplicate, modifiedDuplicate, stolenPattern, distanceBits }
}
