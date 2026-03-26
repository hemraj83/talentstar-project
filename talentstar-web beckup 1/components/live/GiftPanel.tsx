"use client"

import { useEffect, useState } from "react"
import { useWalletOptional } from "@/components/providers/WalletProvider"

type Gift = {
  id: string
  name: string
  emoji: string
  coins: number
}

type GiftAnimation = {
  id: string
  userId: string
  gift: Gift
  amount: number
}

type RemoteGift = {
  eventId: string
  gift: Gift
  fromUserId: string
  amount: number
}

export default function GiftPanel({
  liveId = "",
  creatorId = "",
  userId = null,
  onGiftSent,
  remoteGift = null,
}: {
  liveId?: string
  creatorId?: string
  userId?: string | null
  onGiftSent?: () => void
  /** From WebSocket — another viewer sent a gift */
  remoteGift?: RemoteGift | null
}) {
  const wallet = useWalletOptional()
  const [gifts, setGifts] = useState<Gift[]>([])
  const [sending, setSending] = useState<string | null>(null)
  const [animations, setAnimations] = useState<GiftAnimation[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!remoteGift?.eventId) return
    const id = `remote_${remoteGift.eventId}`
    setAnimations((prev) => {
      if (prev.some((x) => x.id === id)) return prev
      return [
        ...prev,
        {
          id,
          userId: remoteGift.fromUserId,
          gift: remoteGift.gift,
          amount: remoteGift.amount,
        },
      ]
    })
    const t = window.setTimeout(() => {
      setAnimations((a) => a.filter((x) => x.id !== id))
    }, 3200)
    return () => window.clearTimeout(t)
  }, [remoteGift?.eventId, remoteGift?.fromUserId, remoteGift?.amount, remoteGift?.gift])

  useEffect(() => {
    fetch("/api/live/gifts")
      .then((r) => r.json())
      .then((d: { gifts?: unknown }) => {
        const list = Array.isArray(d?.gifts) ? d.gifts : []
        setGifts(list.filter((g): g is Gift => g && typeof g === "object" && typeof (g as Gift).id === "string"))
      })
      .catch(() => setGifts([]))
  }, [])

  const handleSend = async (gift: Gift) => {
    if (!userId || !wallet || sending) return
    if ((wallet.balance ?? 0) < gift.coins) {
      setError("Not enough coins")
      return
    }
    setSending(gift.id)
    setError(null)
    wallet.optimisticDeduct(gift.coins)
    try {
      const res = await fetch("/api/live/gift", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          creatorId,
          giftId: gift.id,
          liveId,
        }),
      })
      const data = (await res.json()) as {
        success?: boolean
        error?: string
        gift?: Gift
      }
      if (!res.ok) {
        wallet.revertDeduct(gift.coins)
        setError(data.error ?? "Failed")
        return
      }
      if (data.success && data.gift) {
        const g = data.gift
        setAnimations((prev) => [
          ...prev,
          {
            id: `anim_${Date.now()}`,
            userId,
            gift: g,
            amount: g.coins ?? gift.coins,
          },
        ])
        setTimeout(() => {
          setAnimations((a) => a.slice(1))
        }, 3000)
        void wallet.refresh()
        onGiftSent?.()
      } else {
        wallet.revertDeduct(gift.coins)
        setError(data.error ?? "Failed")
      }
    } catch {
      wallet.revertDeduct(gift.coins)
      setError("Failed")
    } finally {
      setSending(null)
    }
  }

  if (!liveId || !creatorId) {
    return (
      <div className="ts-card flex flex-col items-center justify-center rounded-2xl border border-white/10 p-8">
        <div className="text-4xl">🎁</div>
        <div className="mt-4 text-sm font-semibold text-white">Live ended</div>
        <div className="mt-2 text-xs text-white/60">Gifts unavailable</div>
      </div>
    )
  }

  if (!userId || !wallet) {
    return (
      <div className="ts-card flex flex-col items-center justify-center rounded-2xl border border-white/10 p-8">
        <div className="text-4xl">🎁</div>
        <div className="mt-4 text-sm font-semibold text-white">Send a gift</div>
        <div className="mt-2 text-xs text-white/60">Sign in to send gifts</div>
      </div>
    )
  }

  return (
    <div className="relative">
      {animations.length > 0 && (
        <div className="absolute left-0 right-0 top-0 z-10 flex justify-center">
          {animations.map((a) => (
            <div
              key={a.id}
              className="animate-gift-float rounded-xl border border-amber-500/30 bg-amber-500/20 px-4 py-2 shadow-lg"
            >
              <span className="text-2xl">{a?.gift?.emoji ?? "🎁"}</span>
              <span className="ml-2 font-semibold text-white">
                {(a?.userId ?? "").slice(0, 8)}… sent ⭐{(a?.amount ?? 0).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="ts-card rounded-2xl border border-white/10 p-4">
        <div className="mb-3 text-sm font-semibold text-white">Send a gift</div>
        {error && (
          <p className="mb-2 text-xs text-amber-400">{error}</p>
        )}
        <div className="flex flex-wrap gap-2">
          {(gifts ?? []).map((g) => (
            <button
              key={g.id}
              onClick={() => g && void handleSend(g)}
              disabled={sending !== null || (wallet.balance ?? 0) < (g?.coins ?? 0)}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-50 ts-focus-ring"
            >
              <span className="text-lg">{g?.emoji ?? "🎁"}</span>
              <span>{g?.name ?? "Gift"}</span>
              <span className="text-[var(--ts-accent)]">⭐{(g?.coins ?? 0).toLocaleString()}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-white/50">
          Balance: ⭐{(wallet.balance ?? 0).toLocaleString()}
        </p>
      </div>

      <style>{`
        @keyframes gift-float {
          0% { opacity: 0; transform: translateY(20px) scale(0.9); }
          20% { opacity: 1; transform: translateY(0) scale(1); }
          80% { opacity: 1; transform: translateY(-10px) scale(1); }
          100% { opacity: 0; transform: translateY(-30px) scale(0.95); }
        }
        .animate-gift-float {
          animation: gift-float 3s ease-out forwards;
        }
      `}</style>
    </div>
  )
}
