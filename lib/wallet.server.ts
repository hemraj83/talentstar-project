import "server-only"

import { FieldValue } from "firebase-admin/firestore"
import { getDb } from "@/lib/firestore"

export type UserWallet = {
  coins: number
  creatorEarnings: number
  referralEarnings: number
}

export async function getUserWallet(uid: string): Promise<UserWallet> {
  const snap = await getDb().collection("users").doc(uid).get()
  const d = (snap.exists ? (snap.data() as Partial<UserWallet>) : {}) ?? {}
  return {
    coins: typeof d.coins === "number" ? d.coins : 0,
    creatorEarnings: typeof d.creatorEarnings === "number" ? d.creatorEarnings : 0,
    referralEarnings: typeof d.referralEarnings === "number" ? d.referralEarnings : 0,
  }
}

export function ensureWalletDefaults(
  t: FirebaseFirestore.Transaction,
  userRef: FirebaseFirestore.DocumentReference,
  data?: Partial<UserWallet>,
) {
  const patch: Partial<UserWallet> = {}
  if (typeof data?.coins !== "number") patch.coins = 0
  if (typeof data?.creatorEarnings !== "number") patch.creatorEarnings = 0
  if (typeof data?.referralEarnings !== "number") patch.referralEarnings = 0
  if (Object.keys(patch).length) t.set(userRef, patch, { merge: true })
}

export async function incrementUserCoins(uid: string, amount: number) {
  if (!Number.isFinite(amount) || amount === 0) return
  await getDb().collection("users").doc(uid).set({ coins: FieldValue.increment(amount) }, { merge: true })
}

