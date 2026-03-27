"use client"

import { useEffect, useState } from "react"

type GiftAnim = {
  emoji: string
  name: string
  coins: number
  fromLabel: string
  key: string
}

export default function LiveGiftOverlay({
  payload,
  onDone,
}: {
  payload: GiftAnim | null
  onDone?: () => void
}) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!payload) {
      setVisible(false)
      return
    }
    setVisible(true)
    const t = window.setTimeout(() => {
      setVisible(false)
      onDone?.()
    }, 4200)
    return () => window.clearTimeout(t)
  }, [payload?.key, onDone])

  if (!payload || !visible) return null

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center">
      <div className="animate-live-gift-pop flex max-w-[min(92vw,420px)] flex-col items-center rounded-3xl border border-amber-400/40 bg-gradient-to-b from-amber-500/25 to-rose-600/20 px-10 py-8 shadow-[0_0_80px_rgba(251,191,36,0.35)] backdrop-blur-md">
        <span className="text-7xl drop-shadow-lg">{payload.emoji}</span>
        <p className="mt-3 text-center text-lg font-bold text-white">{payload.name}</p>
        <p className="mt-1 text-sm text-amber-100/90">
          {payload.fromLabel} · ⭐{payload.coins.toLocaleString()}
        </p>
      </div>
      <style>{`
        @keyframes live-gift-pop {
          0% { opacity: 0; transform: scale(0.85) translateY(24px); }
          12% { opacity: 1; transform: scale(1.06) translateY(0); }
          88% { opacity: 1; transform: scale(1) translateY(0); }
          100% { opacity: 0; transform: scale(0.96) translateY(-12px); }
        }
        .animate-live-gift-pop {
          animation: live-gift-pop 4.1s ease-out forwards;
        }
      `}</style>
    </div>
  )
}
