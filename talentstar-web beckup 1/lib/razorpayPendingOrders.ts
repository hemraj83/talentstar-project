/** Maps Razorpay order id → metadata until payment verified or TTL. */

export type PendingRazorpayOrder = {
  userId: string
  packageId: string
  createdAt: number
}

const map = new Map<string, PendingRazorpayOrder>()
const TTL_MS = 60 * 60 * 1000

export function setPendingOrder(orderId: string, meta: Omit<PendingRazorpayOrder, "createdAt">): void {
  map.set(orderId, { ...meta, createdAt: Date.now() })
  prune()
}

export function takePendingOrder(orderId: string): PendingRazorpayOrder | null {
  prune()
  const v = map.get(orderId)
  if (!v) return null
  map.delete(orderId)
  return v
}

function prune(): void {
  const now = Date.now()
  for (const [k, v] of map) {
    if (now - v.createdAt > TTL_MS) map.delete(k)
  }
}
