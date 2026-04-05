"use client"

import { useCallback, useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { getTipGiftPreset } from "@/lib/tipGifts"

const EVENT = "talentstar-tip-sent"

export type TipSentDetail = {
  videoId: string
  creatorId?: string
  amount: number
  giftId?: string
}

export function dispatchTipSentAnimation(detail: TipSentDetail) {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent(EVENT, { detail }))
}

type Burst = { id: string; giftId: string; amount: number }

export default function TipVideoGiftOverlay({ videoId }: { videoId: string }) {
  const [bursts, setBursts] = useState<Burst[]>([])

  const onTip = useCallback(
    (e: Event) => {
      const ce = e as CustomEvent<TipSentDetail>
      const d = ce.detail
      if (!d || d.videoId !== videoId) return
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const burst: Burst = {
        id,
        giftId: d.giftId && d.giftId.length > 0 ? d.giftId : "heart",
        amount: d.amount,
      }
      setBursts((b) => [...b.slice(-4), burst])
      window.setTimeout(() => {
        setBursts((b) => b.filter((x) => x.id !== id))
      }, 2400)
    },
    [videoId],
  )

  useEffect(() => {
    window.addEventListener(EVENT, onTip)
    return () => window.removeEventListener(EVENT, onTip)
  }, [onTip])

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[18] overflow-hidden rounded-3xl"
      aria-hidden
    >
      <AnimatePresence>
        {bursts.map((b) => (
          <GiftBurst key={b.id} giftId={b.giftId} amount={b.amount} />
        ))}
      </AnimatePresence>
    </div>
  )
}

function GiftBurst({ giftId, amount }: { giftId: string; amount: number }) {
  const preset = getTipGiftPreset(giftId) ?? getTipGiftPreset("heart")!
  const particles = 14
  return (
    <div className="absolute inset-0">
      <motion.div
        className="absolute bottom-6 right-4 flex max-w-[min(100%,280px)] flex-col items-end gap-1"
        initial={{ opacity: 0, x: 24, scale: 0.85 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        exit={{ opacity: 0, y: -12 }}
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
      >
        <div
          className="rounded-2xl border border-white/25 px-3.5 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)] backdrop-blur-xl backdrop-saturate-150 ring-1 ring-white/10"
          style={{
            background: `linear-gradient(145deg, ${preset.accent}40, rgba(8,8,12,0.72))`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="text-2xl drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]">{preset.emoji}</span>
            <div className="min-w-0 text-right">
              <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/65">
                You supported this creator
              </div>
              <div className="mt-0.5 text-sm font-bold tabular-nums tracking-tight text-white drop-shadow-sm">
                {preset.label} · ⭐{amount.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {Array.from({ length: particles }).map((_, i) => {
        const angle = (i / particles) * Math.PI * 2 + i * 0.2
        const dist = 80 + (i % 5) * 28
        const tx = Math.cos(angle) * dist
        const ty = Math.sin(angle) * dist - 120 - (i % 4) * 20
        return (
          <motion.span
            key={i}
            className="absolute bottom-[18%] right-[12%] text-xl"
            initial={{ opacity: 0, scale: 0.3, x: 0, y: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.4, 1.1, 0.9],
              x: tx,
              y: ty,
            }}
            transition={{
              duration: 1.35,
              delay: i * 0.03,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {preset.emoji}
          </motion.span>
        )
      })}

      <motion.div
        className="absolute inset-0 bg-gradient-to-t from-fuchsia-500/10 via-transparent to-amber-400/5"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.9, 0] }}
        transition={{ duration: 1.1 }}
      />
    </div>
  )
}
