/**
 * Razorpay Orders + payment verification (server).
 * Env: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET
 */

import crypto from "node:crypto"

const ORDERS_URL = "https://api.razorpay.com/v1/orders"

export function razorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim())
}

function basicAuthHeader(): string {
  const key = process.env.RAZORPAY_KEY_ID ?? ""
  const secret = process.env.RAZORPAY_KEY_SECRET ?? ""
  return `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`
}

/** amountPaise: INR smallest unit */
export async function createRazorpayOrder(options: {
  amountPaise: number
  receipt: string
  notes?: Record<string, string>
}): Promise<{ id: string; amount: number; currency: string }> {
  if (!razorpayConfigured()) {
    throw new Error("RAZORPAY_NOT_CONFIGURED")
  }
  const body = {
    amount: options.amountPaise,
    currency: "INR",
    receipt: options.receipt.slice(0, 40),
    payment_capture: 1,
    notes: options.notes ?? {},
  }
  const res = await fetch(ORDERS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: basicAuthHeader(),
    },
    body: JSON.stringify(body),
  })
  const data = (await res.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } }
  if (!res.ok) {
    throw new Error(data.error?.description ?? "RAZORPAY_ORDER_FAILED")
  }
  if (!data.id) throw new Error("RAZORPAY_ORDER_FAILED")
  return { id: data.id, amount: Number(data.amount) || options.amountPaise, currency: data.currency ?? "INR" }
}

export function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string): boolean {
  if (!razorpayConfigured()) return false
  const secret = process.env.RAZORPAY_KEY_SECRET ?? ""
  const expected = crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex")
  const a = expected.toLowerCase()
  const b = String(signature).toLowerCase()
  if (a.length !== b.length) return false
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"))
  } catch {
    return a === b
  }
}
