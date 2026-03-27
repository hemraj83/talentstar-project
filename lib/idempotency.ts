/**
 * In-memory idempotency for financial POSTs (single-process).
 * Key: userId + client-provided idempotencyKey → cached JSON snapshot.
 */

type Entry = { expiresAt: number; status: number; body: string }

const store = new Map<string, Entry>()
const TTL_MS = 24 * 60 * 60 * 1000

function prune(): void {
  const t = Date.now()
  for (const [k, v] of store) {
    if (v.expiresAt < t) store.delete(k)
  }
}

export function getIdempotentResponse(
  userId: string,
  idempotencyKey: string,
): { status: number; body: string } | null {
  prune()
  const k = `${userId}:${idempotencyKey}`
  const e = store.get(k)
  if (!e || e.expiresAt < Date.now()) return null
  return { status: e.status, body: e.body }
}

export function setIdempotentResponse(
  userId: string,
  idempotencyKey: string,
  status: number,
  body: unknown,
): void {
  prune()
  const k = `${userId}:${idempotencyKey}`
  store.set(k, {
    expiresAt: Date.now() + TTL_MS,
    status,
    body: JSON.stringify(body),
  })
}
