import "server-only"

import { FieldValue } from "firebase-admin/firestore"
import { getDb } from "@/lib/firestore"
import { ensureWalletDefaults, type UserWallet } from "@/lib/wallet.server"

export type TipResult = {
  newBalance: number
  split: { creator: number; referrer: number; platform: number }
}

function computeSplit(amount: number, hasReferrer: boolean) {
  if (hasReferrer) {
    const creator = Math.floor(amount * 0.7)
    const referrer = Math.floor(amount * 0.1)
    const platform = Math.max(0, amount - creator - referrer)
    return { creator, referrer, platform }
  }
  const creator = Math.floor(amount * 0.75)
  const platform = Math.max(0, amount - creator)
  return { creator, referrer: 0, platform }
}

export async function handleTip(options: {
  viewerId: string
  creatorId: string
  amount: number
  videoId?: string | null
  idempotencyKey: string
  giftId?: string | null
}): Promise<TipResult> {
  const viewerId = options.viewerId.trim()
  const creatorId = options.creatorId.trim()
  const amount = Math.floor(Number(options.amount) || 0)
  const idempotencyKey = options.idempotencyKey.trim()
  const videoId = options.videoId ? String(options.videoId).trim() : null
  const giftId = options.giftId ? String(options.giftId).trim() : null

  if (!viewerId || !creatorId) throw new Error("INVALID_USER")
  if (viewerId === creatorId) throw new Error("SELF_TRANSFER")
  if (!idempotencyKey) throw new Error("IDEMPOTENCY_REQUIRED")
  if (amount <= 0) throw new Error("INVALID_AMOUNT")

  const db = getDb()
  const viewerRef = db.collection("users").doc(viewerId)
  const creatorRef = db.collection("users").doc(creatorId)
  const platformRef = db.collection("users").doc("platform")

  const now = new Date().toISOString()
  const txId = `${now.replace(/[:.]/g, "-")}-${viewerId.slice(0, 8)}-${idempotencyKey.slice(0, 22)}`

  const viewerTxRef = viewerRef.collection("transactions").doc(txId)
  const creatorTxRef = creatorRef.collection("transactions").doc(txId)
  const platformTxRef = platformRef.collection("transactions").doc(txId)

  let referrerRef: FirebaseFirestore.DocumentReference | null = null
  let referrerTxRef: FirebaseFirestore.DocumentReference | null = null

  try {
    const result = await db.runTransaction(async (t) => {
      // READS (must all happen before any writes)
      const existingTx = await t.get(viewerTxRef)
      const viewerSnap = await t.get(viewerRef)
      const creatorSnap = await t.get(creatorRef)
      const platformSnap = await t.get(platformRef)

      if (existingTx.exists) {
        const data = existingTx.data() as { newBalance?: number; split?: TipResult["split"] } | undefined
        return {
          newBalance: typeof data?.newBalance === "number" ? data.newBalance : 0,
          split:
            data?.split && typeof data.split === "object"
              ? data.split
              : ({ creator: 0, referrer: 0, platform: 0 } as TipResult["split"]),
        }
      }

      if (!viewerSnap.exists || !creatorSnap.exists) throw new Error("USER_NOT_FOUND")

      const viewerData = viewerSnap.data() as UserWallet | undefined
      const viewerCoinsRaw = typeof viewerData?.coins === "number" ? viewerData.coins : 0

      const creatorData = creatorSnap.data() as { referredBy?: string } | undefined
      const referredBy = String(creatorData?.referredBy ?? "").trim()
      const hasReferrer = Boolean(referredBy && referredBy !== creatorId && referredBy !== viewerId)
      const split = computeSplit(amount, hasReferrer)

      let refSnap: FirebaseFirestore.DocumentSnapshot | null = null
      if (split.referrer > 0 && hasReferrer) {
        referrerRef = db.collection("users").doc(referredBy)
        refSnap = await t.get(referrerRef)
      }

      // DEV MODE ONLY: bypass insufficient-balance validation without inflating coins.
      // Important: do not write yet — only adjust local variable for validation.
      const devBypassInsufficient =
        process.env.NODE_ENV === "development" && viewerCoinsRaw < amount
      const viewerCoinsEffective = devBypassInsufficient ? amount : viewerCoinsRaw

      if (viewerCoinsEffective < amount) throw new Error("INSUFFICIENT_BALANCE")

      const newBalance = Math.max(0, viewerCoinsRaw - amount)

      const baseTx = {
        id: txId,
        fromUserId: viewerId,
        toUserId: creatorId,
        amount,
        type: giftId ? "gift" : "tip",
        createdAt: now,
        videoId,
        giftId,
        split,
        newBalance,
      }

      // WRITES (after all reads)
      ensureWalletDefaults(t, viewerRef, viewerSnap.data() as UserWallet | undefined)
      ensureWalletDefaults(t, creatorRef, creatorSnap.data() as UserWallet | undefined)
      ensureWalletDefaults(
        t,
        platformRef,
        platformSnap.exists ? (platformSnap.data() as UserWallet) : undefined,
      )

      // Apply spend
      if (devBypassInsufficient) {
        // Dev-mode bypass: do not inflate coins; clamp to 0.
        t.set(viewerRef, { coins: newBalance }, { merge: true })
      } else {
        t.update(viewerRef, { coins: FieldValue.increment(-amount) })
      }

      // Apply earnings buckets
      if (split.creator > 0) t.update(creatorRef, { creatorEarnings: FieldValue.increment(split.creator) })
      if (split.platform > 0) {
        t.set(
          platformRef,
          { uid: "platform", coins: 0, creatorEarnings: 0, referralEarnings: 0 },
          { merge: true },
        )
        t.update(platformRef, { creatorEarnings: FieldValue.increment(split.platform) })
      }

      // Referral (if referrer missing, redirect share to platform to keep conservation)
      if (split.referrer > 0 && hasReferrer && referrerRef) {
        if (refSnap?.exists) {
          ensureWalletDefaults(t, referrerRef, refSnap.data() as UserWallet | undefined)
          t.update(referrerRef, { referralEarnings: FieldValue.increment(split.referrer) })
          referrerTxRef = referrerRef.collection("transactions").doc(txId)
        } else {
          // move referrer share to platform
          if (split.platform > 0) {
            t.update(platformRef, { creatorEarnings: FieldValue.increment(split.referrer) })
          } else {
            // platform had zero share originally; still ensure platform doc exists
            t.set(
              platformRef,
              { uid: "platform", coins: 0, creatorEarnings: 0, referralEarnings: 0 },
              { merge: true },
            )
            t.update(platformRef, { creatorEarnings: FieldValue.increment(split.referrer) })
          }
          split.platform += split.referrer
          split.referrer = 0
        }
      }

      // Write per-user transaction rows (subcollection) for fast history queries.
      t.set(viewerTxRef, { ...baseTx, direction: "debit" })
      t.set(creatorTxRef, { ...baseTx, direction: "credit", earningBucket: "creatorEarnings" })
      t.set(platformTxRef, { ...baseTx, direction: "credit", earningBucket: "platform" })
      if (referrerTxRef) {
        t.set(referrerTxRef, { ...baseTx, direction: "credit", earningBucket: "referralEarnings" })
      }

      // Leaderboard: per-video supporters totals
      if (videoId) {
        const supporterRef = db.collection("videos").doc(videoId).collection("supporters").doc(viewerId)
        t.set(
          supporterRef,
          {
            userId: viewerId,
            coinsSpent: FieldValue.increment(amount),
            updatedAt: now,
          },
          { merge: true },
        )
      }

      return { newBalance, split }
    })

    return result
  } catch (error) {
    console.error("TIP ERROR", error)
    throw error
  }
}

