"use client"

import { useEffect, useState } from "react"
import { motion, useReducedMotion } from "framer-motion"

type Props = {
  sideA: number
  sideB: number
  labelLeft?: string
  labelRight?: string
  pulse?: boolean
}

export default function BattleScoreBar({ sideA, sideB, labelLeft = "A", labelRight = "B", pulse }: Props) {
  const reduce = useReducedMotion()
  const total = sideA + sideB
  const pctA = total > 0 ? (sideA / total) * 100 : 50
  const [displayPct, setDisplayPct] = useState(pctA)

  useEffect(() => {
    setDisplayPct(pctA)
  }, [pctA])

  return (
    <div className="w-full space-y-2">
      <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-white/40">
        <span className="text-amber-200/90">{labelLeft}</span>
        <span className="text-rose-200/90">{labelRight}</span>
      </div>
      <div
        className={`relative h-4 w-full overflow-hidden rounded-full bg-zinc-900 ring-1 ring-white/10 ${pulse ? "ring-red-500/50 shadow-[0_0_20px_-4px_rgba(239,68,68,0.5)]" : ""}`}
      >
        <motion.div
          className="absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-rose-600"
          initial={false}
          animate={{ width: `${displayPct}%` }}
          transition={{
            duration: reduce ? 0.2 : 0.72,
            ease: [0.22, 1, 0.36, 1],
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/10 to-transparent" />
      </div>
      <div className="flex justify-between text-xs tabular-nums text-white/50">
        <motion.span
          key={`a-${pctA.toFixed(1)}`}
          initial={reduce ? false : { scale: 1.08, y: -2 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 480, damping: 24 }}
          className="inline-block"
        >
          {pctA.toFixed(1)}%
        </motion.span>
        <motion.span
          key={`b-${(100 - pctA).toFixed(1)}`}
          initial={reduce ? false : { scale: 1.08, y: -2 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 480, damping: 24 }}
          className="inline-block"
        >
          {(100 - pctA).toFixed(1)}%
        </motion.span>
      </div>
    </div>
  )
}
