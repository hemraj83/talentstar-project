"use client"

import { useCallback, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { FaBolt, FaCoins, FaGift, FaHeart, FaPoll } from "react-icons/fa"
import { createClientId } from "@/lib/clientId"
import { randomFloatCentered } from "@/lib/webCryptoRandom"

type Props = {
  onLike: () => void
  onSendCoins: () => void
  onGift: () => void
  onVote: () => void
  onBoost: () => void
  disabled?: boolean
  /** Show floating burst (parent can increment) */
  burstKey?: number
}

export default function GiftPanel({
  onLike,
  onSendCoins,
  onGift,
  onVote,
  onBoost,
  disabled,
  burstKey = 0,
}: Props) {
  const reduce = useReducedMotion()
  const [hearts, setHearts] = useState<{ id: string; x: number }[]>([])

  const spawnBurst = useCallback(() => {
    const id = createClientId("heart")
    setHearts((h) => [...h.slice(-12), { id, x: randomFloatCentered(30) }])
    window.setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 1400)
  }, [])

  return (
    <div className="relative">
      <AnimatePresence>
        {burstKey > 0 ? (
          <motion.div
            key={burstKey}
            className="pointer-events-none absolute bottom-full left-1/2 z-20 -translate-x-1/2 text-4xl"
            aria-hidden
            initial={{ opacity: 0, scale: 0.35, y: 18, rotate: -8 }}
            animate={
              reduce
                ? { opacity: 1, scale: 1, y: -12 }
                : {
                    opacity: [0, 1, 1, 0],
                    scale: [0.35, 1.2, 1.08, 0.88],
                    y: [18, -14, -32, -56],
                    rotate: [-8, 6, -3, 0],
                  }
            }
            exit={{ opacity: 0, scale: 0.75, y: -64 }}
            transition={{
              duration: reduce ? 0.2 : 0.95,
              times: [0, 0.18, 0.55, 1],
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            ✨🎁✨
          </motion.div>
        ) : null}
      </AnimatePresence>
      {hearts.map((h) => (
        <motion.span
          key={h.id}
          className="pointer-events-none absolute bottom-8 left-1/2 text-2xl text-rose-400"
          initial={{
            opacity: 1,
            y: 0,
            scale: 1,
            rotate: 0,
            x: `calc(-50% + ${h.x}px)`,
          }}
          animate={
            reduce
              ? { opacity: 0, y: -48, x: `calc(-50% + ${h.x}px)` }
              : {
                  opacity: [1, 1, 0],
                  y: [0, -40, -92],
                  scale: [1, 1.18, 1.4],
                  rotate: [0, 14, -20],
                  x: `calc(-50% + ${h.x}px)`,
                }
          }
          transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
          aria-hidden
        >
          ❤️
        </motion.span>
      ))}
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-zinc-950/90 p-3 shadow-[0_-8px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl">
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onLike()
            spawnBurst()
          }}
          className="ts-focus-ring flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-950/50 text-rose-300 transition hover:bg-rose-900/60 disabled:opacity-40"
          aria-label="Like"
        >
          <FaHeart className="text-lg" />
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onSendCoins}
          className="ts-focus-ring flex h-12 min-w-[52px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 text-amber-200 transition hover:bg-amber-900/50 disabled:opacity-40"
        >
          <FaCoins />
          <span className="text-xs font-bold">Coins</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onGift()
            spawnBurst()
          }}
          className="ts-focus-ring flex h-12 min-w-[52px] items-center justify-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-950/40 px-3 text-violet-200 transition hover:bg-violet-900/50 disabled:opacity-40"
        >
          <FaGift />
          <span className="text-xs font-bold">Gift</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onVote}
          className="ts-focus-ring flex h-12 min-w-[52px] items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-950/30 px-3 text-cyan-200 transition hover:bg-cyan-900/40 disabled:opacity-40"
        >
          <FaPoll />
          <span className="text-xs font-bold">Vote</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onBoost}
          className="ts-focus-ring flex h-12 min-w-[52px] items-center justify-center gap-1.5 rounded-xl border border-red-500/50 bg-gradient-to-br from-red-950/80 to-black px-3 text-amber-200 shadow-[0_0_20px_-4px_rgba(239,68,68,0.45)] transition hover:brightness-110 disabled:opacity-40"
        >
          <FaBolt />
          <span className="text-xs font-bold">Boost</span>
        </button>
      </div>
    </div>
  )
}
