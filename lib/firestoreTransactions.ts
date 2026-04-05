import "server-only"

import { getDb } from "@/lib/firestore"

export type FirestoreWalletTx = {
  id: string
  fromUserId: string
  toUserId: string
  amount: number
  type: string
  createdAt: string
  videoId?: string | null
  giftId?: string | null
  direction?: "debit" | "credit"
}

export async function getUserFirestoreTransactions(
  userId: string,
  options?: { limit?: number; offset?: number },
): Promise<FirestoreWalletTx[]> {
  const limit = Math.min(100, Math.max(1, options?.limit ?? 50))
  const offset = Math.max(0, options?.offset ?? 0)
  const snap = await getDb()
    .collection("users")
    .doc(userId)
    .collection("transactions")
    .orderBy("createdAt", "desc")
    .offset(offset)
    .limit(limit)
    .get()

  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreWalletTx, "id">) }))
}

