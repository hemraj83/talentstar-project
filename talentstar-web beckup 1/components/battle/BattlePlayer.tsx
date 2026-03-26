"use client"

import { motion, useReducedMotion } from "framer-motion"
import type { BattleParticipantMode } from "@/lib/battleTypes"

type Props = {
  name: string
  score: number
  align: "left" | "right"
  accent: "gold" | "red"
  /** Team mode */
  teamName?: string | null
  teamMembers?: string[]
  /** AI mode (side B typically) */
  participantMode?: BattleParticipantMode
  aiLabel?: string | null
  compact?: boolean
}

export default function BattlePlayer({
  name,
  score,
  align,
  accent,
  teamName,
  teamMembers,
  participantMode,
  aiLabel,
  compact,
}: Props) {
  const reduce = useReducedMotion()
  const isAi = participantMode === "ai"
  const border =
    accent === "gold"
      ? "border-amber-500/40 shadow-[0_0_24px_-4px_rgba(245,197,66,0.2)]"
      : "border-rose-500/45 shadow-[0_0_28px_-4px_rgba(239,68,68,0.25)]"

  return (
    <div
      className={`flex min-w-0 flex-1 flex-col ${align === "right" ? "items-end text-right" : "items-start text-left"}`}
    >
      <div
        className={`flex max-w-full items-center gap-2 rounded-2xl border bg-black/50 px-3 py-2 backdrop-blur-md ${border} ${compact ? "py-1.5" : ""}`}
      >
        {isAi ? (
          <span className="shrink-0 rounded-md bg-violet-600/40 px-1.5 py-0.5 text-[10px] font-bold text-violet-100">
            🤖 AI
          </span>
        ) : null}
        <div className="min-w-0">
          {teamName ? (
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/80">{teamName}</div>
          ) : null}
          <div className={`truncate font-bold text-white ${compact ? "text-sm" : "text-base sm:text-lg"}`}>
            {isAi && aiLabel ? (
              <span>
                <span className="text-white/50">AI · </span>
                {aiLabel}
              </span>
            ) : (
              name
            )}
          </div>
          {isAi ? (
            <div className="text-[10px] text-violet-300/80">AI Generated performance</div>
          ) : null}
          {teamMembers && teamMembers.length > 0 ? (
            <div
              className={`mt-1 flex flex-wrap gap-1 ${align === "right" ? "justify-end" : "justify-start"}`}
            >
              {teamMembers.slice(0, 4).map((m) => (
                <span
                  key={m}
                  className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] text-white/55"
                >
                  {m}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <motion.div
        key={score.toFixed(2)}
        className={`mt-2 font-mono text-2xl font-black tabular-nums sm:text-3xl ${accent === "gold" ? "text-amber-300" : "text-rose-300"}`}
        initial={reduce ? false : { scale: 1.12, y: -6 }}
        animate={{ scale: 1, y: 0 }}
        transition={{
          type: "spring",
          stiffness: 520,
          damping: 22,
          mass: 0.65,
        }}
      >
        {score.toFixed(1)}
      </motion.div>
    </div>
  )
}
