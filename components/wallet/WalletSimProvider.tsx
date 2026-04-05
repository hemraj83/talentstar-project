"use client"

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import { computeTipSplit, type TipSplit } from "@/lib/tipSplit"
import { COIN_PACK_ROWS, type PurchasePackageId } from "@/lib/coinPackages"

export type WalletSimUser = {
  id: string
  referralCode: string
  referredBy: string | null
  coins: number
  creatorEarnings: number
  referralEarnings: number
}

export type WalletSimTx = {
  id: string
  atISO: string
  type: "purchase" | "tip" | "gift" | "referral_commission" | "platform_fee" | "ad_reward"
  fromUserId: string | null
  toUserId: string | null
  amountCoins: number
  videoId: string | null
  split?: TipSplit
}

export type VideoSupporterRow = { userId: string; coinsSpent: number }

export type CoinPackId = PurchasePackageId

/** Same packs as `lib/coinPackages` / server — ₹100 → 10,000 coins, etc. */
export const COIN_PACKS: readonly { id: CoinPackId; rupees: number; coins: number }[] = COIN_PACK_ROWS.map(
  (p) => ({ id: p.id as CoinPackId, rupees: p.rupees, coins: p.coins }),
)

function referralCodeFor(userId: string) {
  const id = String(userId || "").trim()
  const base = id.slice(0, 4).toUpperCase().padEnd(4, "X")
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  const suffix = (h % 1_679_616).toString(36).toUpperCase().padStart(4, "0")
  return `TS${base}${suffix}`
}

function makeTxId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`
}

type WalletSimApi = {
  platform: WalletSimUser
  getUser: (id: string) => WalletSimUser | null
  ensureUser: (id: string) => void
  getCoins: (id: string) => number
  purchasePack: (userId: string, packId: CoinPackId) => { ok: boolean; added: number }
  /** Free credits (e.g. ad reward) — same ledger as purchases for UI consistency */
  grantCoins: (userId: string, amountCoins: number) => { ok: boolean; newBalance: number }
  handleTip: (args: {
    viewerId: string
    creatorId: string
    amountCoins: number
    videoId?: string | null
  }) => { ok: boolean; split: TipSplit; newViewerCoins: number }
  getTopSupporters: (videoId: string, limit?: number) => VideoSupporterRow[]
  getRecentTransactions: (userId: string, limit?: number) => WalletSimTx[]
  getReferralDashboard: (userId: string) => { referralCode: string; referralEarnings: number; invited: WalletSimUser[] }
  getCreatorDashboard: (creatorId: string) => { creatorEarnings: number; tipsReceived: number }
}

const Ctx = createContext<WalletSimApi | null>(null)

export function WalletSimProvider({ children }: { children: React.ReactNode }) {
  const currentUserId = useAnonUserId()

  const [users, setUsers] = useState<Record<string, WalletSimUser>>(() => ({
    platform: {
      id: "platform",
      referralCode: "PLATFORM",
      referredBy: null,
      coins: 0,
      creatorEarnings: 0,
      referralEarnings: 0,
    },
  }))

  const [txsByUser, setTxsByUser] = useState<Record<string, WalletSimTx[]>>({})
  const txsByUserRef = useRef(txsByUser)
  txsByUserRef.current = txsByUser

  const [supportersByVideo, setSupportersByVideo] = useState<Record<string, Record<string, number>>>({})

  const ensureUser = useCallback((id: string) => {
    const uid = String(id || "").trim()
    if (!uid) return
    setUsers((prev) => {
      if (prev[uid]) return prev
      return {
        ...prev,
        [uid]: {
          id: uid,
          referralCode: referralCodeFor(uid),
          referredBy: null,
          coins: 1200,
          creatorEarnings: 0,
          referralEarnings: 0,
        },
      }
    })
  }, [])

  useEffect(() => {
    if (!currentUserId) return
    ensureUser(currentUserId)
  }, [currentUserId, ensureUser])

  const getUser = useCallback(
    (id: string) => {
      const uid = String(id || "").trim()
      if (!uid) return null
      return users[uid] ?? null
    },
    [users],
  )

  const getCoins = useCallback((id: string) => users[String(id || "").trim()]?.coins ?? 0, [users])

  const pushTx = useCallback((userId: string, tx: WalletSimTx) => {
    setTxsByUser((prev) => {
      const existing = prev[userId] ?? []
      return { ...prev, [userId]: [tx, ...existing].slice(0, 80) }
    })
  }, [])

  const purchasePack = useCallback(
    (userId: string, packId: CoinPackId) => {
      const uid = String(userId || "").trim()
      const pack = COIN_PACKS.find((p) => p.id === packId)
      if (!uid || !pack) return { ok: false, added: 0 }
      ensureUser(uid)
      setUsers((prev) => {
        const u = prev[uid]
        if (!u) return prev
        return { ...prev, [uid]: { ...u, coins: u.coins + pack.coins } }
      })
      pushTx(uid, {
        id: makeTxId("buy"),
        atISO: new Date().toISOString(),
        type: "purchase",
        fromUserId: null,
        toUserId: uid,
        amountCoins: pack.coins,
        videoId: null,
      })
      return { ok: true, added: pack.coins }
    },
    [ensureUser, pushTx],
  )

  const grantCoins = useCallback(
    (userId: string, amountCoins: number) => {
      const uid = String(userId || "").trim()
      const n = Math.floor(Number(amountCoins) || 0)
      if (!uid || n <= 0) return { ok: false, newBalance: 0 }
      ensureUser(uid)
      let result = { ok: false, newBalance: 0 }
      setUsers((prev) => {
        const u = prev[uid]
        if (!u) return prev
        const nextCoins = u.coins + n
        result = { ok: true, newBalance: nextCoins }
        return { ...prev, [uid]: { ...u, coins: nextCoins } }
      })
      if (result.ok) {
        pushTx(uid, {
          id: makeTxId("ad"),
          atISO: new Date().toISOString(),
          type: "ad_reward",
          fromUserId: null,
          toUserId: uid,
          amountCoins: n,
          videoId: null,
        })
      }
      return result
    },
    [ensureUser, pushTx],
  )

  const handleTip = useCallback(
    (args: { viewerId: string; creatorId: string; amountCoins: number; videoId?: string | null }) => {
      const viewerId = String(args.viewerId || "").trim()
      const creatorId = String(args.creatorId || "").trim()
      const amountCoins = Math.floor(Number(args.amountCoins) || 0)
      const videoId = args.videoId ? String(args.videoId).trim() : null
      if (!viewerId || !creatorId || viewerId === creatorId || amountCoins <= 0) {
        return { ok: false, split: { creator: 0, referrer: 0, platform: 0 }, newViewerCoins: 0 }
      }
      ensureUser(viewerId)
      ensureUser(creatorId)

      const creator = users[creatorId]
      const referrerId = String(creator?.referredBy ?? "").trim()
      const hasReferrer = Boolean(referrerId && referrerId !== creatorId && referrerId !== viewerId)
      if (hasReferrer) ensureUser(referrerId)

      const split = computeTipSplit(amountCoins, hasReferrer)

      let ok = true
      let newViewerCoins = 0
      setUsers((prev) => {
        const v = prev[viewerId]
        const c = prev[creatorId]
        const p = prev.platform
        if (!v || !c || !p) return prev
        if (v.coins < amountCoins) {
          ok = false
          return prev
        }
        const next: Record<string, WalletSimUser> = {
          ...prev,
          [viewerId]: { ...v, coins: v.coins - amountCoins },
          [creatorId]: { ...c, creatorEarnings: c.creatorEarnings + split.creator },
          platform: { ...p, creatorEarnings: p.creatorEarnings + split.platform },
        }
        if (hasReferrer) {
          const r = prev[referrerId]
          if (r) next[referrerId] = { ...r, referralEarnings: r.referralEarnings + split.referrer }
        }
        newViewerCoins = next[viewerId]!.coins
        return next
      })

      if (!ok) return { ok: false, split, newViewerCoins: getCoins(viewerId) }

      const atISO = new Date().toISOString()
      const tx: WalletSimTx = {
        id: makeTxId("tip"),
        atISO,
        type: "tip",
        fromUserId: viewerId,
        toUserId: creatorId,
        amountCoins,
        videoId,
        split,
      }
      pushTx(viewerId, tx)
      pushTx(creatorId, tx)
      pushTx("platform", { ...tx, id: makeTxId("pf"), type: "platform_fee", toUserId: "platform" })
      if (hasReferrer) pushTx(referrerId, { ...tx, id: makeTxId("ref"), type: "referral_commission", toUserId: referrerId })

      if (videoId) {
        setSupportersByVideo((prev) => {
          const cur = prev[videoId] ?? {}
          const next = { ...cur, [viewerId]: (cur[viewerId] ?? 0) + amountCoins }
          return { ...prev, [videoId]: next }
        })
      }
      return { ok: true, split, newViewerCoins }
    },
    [ensureUser, getCoins, pushTx, users],
  )

  const getTopSupporters = useCallback(
    (videoId: string, limit = 3) => {
      const vid = String(videoId || "").trim()
      if (!vid) return []
      const rows = Object.entries(supportersByVideo[vid] ?? {}).map(([userId, coinsSpent]) => ({
        userId,
        coinsSpent,
      }))
      rows.sort((a, b) => b.coinsSpent - a.coinsSpent)
      return rows.slice(0, Math.max(0, limit))
    },
    [supportersByVideo],
  )

  const getRecentTransactions = useCallback((userId: string, limit = 12) => {
    const uid = String(userId || "").trim()
    if (!uid) return []
    return (txsByUserRef.current[uid] ?? []).slice(0, Math.max(0, limit))
  }, [])

  const getReferralDashboard = useCallback(
    (userId: string) => {
      const u = users[userId] ?? null
      const invited = Object.values(users).filter((x) => x.id !== "platform" && x.referredBy === userId)
      return { referralCode: u?.referralCode ?? referralCodeFor(userId), referralEarnings: u?.referralEarnings ?? 0, invited }
    },
    [users],
  )

  const getCreatorDashboard = useCallback(
    (creatorId: string) => {
      const c = users[creatorId]
      const txs = (txsByUserRef.current[creatorId] ?? []).filter((t) => t.type === "tip" || t.type === "gift")
      const tipsReceived = txs.reduce((sum, t) => sum + (t.amountCoins || 0), 0)
      return { creatorEarnings: c?.creatorEarnings ?? 0, tipsReceived }
    },
    [users],
  )

  const value = useMemo<WalletSimApi>(
    () => ({
      platform: users.platform!,
      getUser,
      ensureUser,
      getCoins,
      purchasePack,
      grantCoins,
      handleTip,
      getTopSupporters,
      getRecentTransactions,
      getReferralDashboard,
      getCreatorDashboard,
    }),
    [getUser, ensureUser, getCoins, purchasePack, grantCoins, handleTip, getTopSupporters, getRecentTransactions, getReferralDashboard, getCreatorDashboard, users.platform],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useWalletSimOptional() {
  return useContext(Ctx)
}

