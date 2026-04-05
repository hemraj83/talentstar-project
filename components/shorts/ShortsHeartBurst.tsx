"use client"

import { memo, useMemo } from "react"
import { motion, useReducedMotion } from "framer-motion"
import { FaHeart } from "react-icons/fa"
import { heartBurstJitter, heartBurstTransitions } from "@/lib/shortsEngagementMotion"

type Props = {
  burstId: number
  onComplete?: (id: number) => void
}

/**
 * Double-tap like: delayed ripples + spring pop + jitter (transform/opacity only).
 */
function ShortsHeartBurst({ burstId, onComplete }: Props) {
  const reduceMotion = useReducedMotion()
  const t = heartBurstTransitions
  const j = useMemo(() => heartBurstJitter(burstId), [burstId])
  const targetScale = 1.06 * j.scaleMul

  if (reduceMotion) {
    return (
      <div className="pointer-events-none absolute inset-0 z-[11] flex transform-gpu items-center justify-center">
        <motion.div
          initial={{ scale: 0.85, opacity: 0.9 }}
          animate={{ scale: 1, opacity: 0 }}
          transition={{ duration: 0.22 }}
          onAnimationComplete={() => onComplete?.(burstId)}
          className="relative flex items-center justify-center"
        >
          <FaHeart className="h-20 w-20 text-[#ff2e63]" aria-hidden />
        </motion.div>
      </div>
    )
  }

  const rippleDur = t.ripple.duration * j.rippleDurationMul

  return (
    <div className="pointer-events-none absolute inset-0 z-[11] flex transform-gpu items-center justify-center">
      <motion.div
        className="relative flex h-36 w-36 items-center justify-center sm:h-40 sm:w-40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={t.container}
      >
        <motion.div
          className="absolute rounded-full border-2 border-[#ff2e63]/75"
          style={{
            width: "3.5rem",
            height: "3.5rem",
            left: "50%",
            top: "50%",
            marginLeft: "-1.75rem",
            marginTop: "-1.75rem",
            willChange: "transform, opacity",
          }}
          initial={{ scale: 0.65, opacity: 0.6 }}
          animate={{ scale: 2.45, opacity: 0 }}
          transition={{ ...t.ripple, duration: rippleDur, delay: j.rippleDelay }}
        />
        <motion.div
          className="absolute rounded-full bg-[#ff2e63]/30"
          style={{
            width: "2.75rem",
            height: "2.75rem",
            left: "50%",
            top: "50%",
            marginLeft: "-1.375rem",
            marginTop: "-1.375rem",
            willChange: "transform, opacity",
          }}
          initial={{ scale: 0.55, opacity: 0.55 }}
          animate={{ scale: 1.75, opacity: 0 }}
          transition={{
            ...t.ripple,
            duration: 0.34 * j.rippleDurationMul,
            delay: j.innerRippleDelay,
          }}
        />

        <motion.div
          className="relative flex items-center justify-center"
          initial={{ opacity: 1, x: j.x, y: j.y }}
          animate={{ opacity: 0, x: j.x, y: j.y - 22 }}
          transition={{
            delay: j.fadeDelay,
            duration: 0.36,
            ease: [0.16, 0.84, 0.22, 1],
          }}
          onAnimationComplete={() => onComplete?.(burstId)}
          style={{ willChange: "transform, opacity" }}
        >
          <motion.div
            initial={{ scale: 0.4 * j.scaleMul, y: 14 }}
            animate={{ scale: targetScale, y: 0 }}
            transition={t.heartScale}
            style={{ willChange: "transform" }}
          >
            <FaHeart
              className="h-[5.25rem] w-[5.25rem] text-[#ff2e63] drop-shadow-[0_12px_40px_rgba(255,46,99,0.5)] sm:h-28 sm:w-28"
              aria-hidden
            />
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  )
}

export default memo(ShortsHeartBurst)
