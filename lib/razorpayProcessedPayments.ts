/** Prevent double-crediting the same Razorpay payment id. */

const seen = new Set<string>()

export function wasPaymentProcessed(paymentId: string): boolean {
  return seen.has(paymentId)
}

export function markPaymentProcessed(paymentId: string): void {
  seen.add(paymentId)
}
