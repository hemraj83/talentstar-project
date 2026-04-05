"use client"

import type { ReactNode } from "react"
import { memo, useMemo } from "react"
import Link from "next/link"
import { motion, useReducedMotion, type Transition } from "framer-motion"
import { FaBookmark, FaComment, FaHeart, FaShare } from "react-icons/fa"
import { formatCount } from "@/lib/format"
import {
  instantTapSpring,
  likeBumpTransition,
  lightBumpTransition,
  railBumpTransition,
} from "@/lib/shortsEngagementMotion"

function formatRailLabel(label: number | string): string {
  if (typeof label === "string") return label
  return formatCount(label)
}

/** Stable icon nodes — avoids breaking `memo` on rail buttons. */
const ICON_COMMENT = <FaComment aria-hidden />
const ICON_SHARE = <FaShare aria-hidden />

type RailImpact = "like" | "default" | "light"

const TAP_SCALE: Record<RailImpact, number> = {
  like: 0.86,
  default: 0.9,
  light: 0.94,
}

const BUMP_KEYFRAMES: Record<RailImpact, [number, number, number]> = {
  like: [1, 1.24, 1],
  default: [1, 1.18, 1],
  light: [1, 1.12, 1],
}

const BUMP_TRANSITION: Record<RailImpact, Transition> = {
  like: likeBumpTransition,
  default: railBumpTransition,
  light: lightBumpTransition,
}

const LABEL_LIFT: Record<RailImpact, [number, number, number]> = {
  like: [0, -3, 0],
  default: [0, -2, 0],
  light: [0, -1, 0],
}

function ActionPanel({
  profileHref,
  creatorHandle,
  liked,
  likes,
  comments,
  saved,
  saveBump,
  likeBump,
  onLike,
  onComment,
  onShare,
  onSave,
  giftSlot,
  onSupport,
  supportDisabled,
  supportLoading,
  balance,
  supportCount,
  showStarBurst,
  insufficientAlert,
}: {
  profileHref: string
  creatorHandle: string
  liked: boolean
  likes: number
  comments: number
  saved: boolean
  saveBump?: boolean
  likeBump?: boolean
  onLike: () => void
  onComment: () => void
  onShare: () => void
  onSave: () => void
  giftSlot?: ReactNode
  onSupport?: () => void
  supportDisabled?: boolean
  supportLoading?: boolean
  balance?: number | null
  supportCount?: number
  showStarBurst?: boolean
  insufficientAlert?: boolean
}) {
  const reduceMotion = useReducedMotion()
  const rm = Boolean(reduceMotion)

  const likeLabel = useMemo(() => formatRailLabel(likes), [likes])
  const commentLabel = useMemo(() => formatRailLabel(comments), [comments])

  const likeIcon = useMemo(
    () => (
      <FaHeart
        aria-hidden
        className={liked ? "drop-shadow-[0_0_14px_rgba(236,72,153,0.55)]" : ""}
        style={liked ? { color: "var(--ts-accent)" } : undefined}
      />
    ),
    [liked],
  )

  const bookmarkIcon = useMemo(
    () => (
      <FaBookmark
        aria-hidden
        className={saved ? "text-[var(--ts-accent)] drop-shadow-[0_0_10px_rgba(236,72,153,0.45)]" : ""}
        style={saved ? { fill: "currentColor" } : undefined}
      />
    ),
    [saved],
  )

  return (
    <div className="pointer-events-auto absolute right-2 top-1/2 z-20 flex -translate-y-1/2 transform-gpu flex-col items-center gap-3 sm:right-3 sm:gap-3.5">
      <motion.span
        whileTap={rm ? undefined : { scale: 0.92, opacity: 0.92 }}
        transition={instantTapSpring}
        className="inline-flex touch-manipulation"
      >
        <Link
          href={profileHref}
          className="ts-glow-hover ts-glass-pill grid h-12 w-12 place-items-center overflow-hidden rounded-2xl ring-1 ring-white/[0.08] transition-[box-shadow,background-color] duration-200 ease-out hover:bg-white/[0.07] active:brightness-110 ts-focus-ring"
          aria-label="Creator profile"
        >
          <span className="text-xs font-extrabold text-white">
            {creatorHandle.slice(0, 2).toUpperCase()}
          </span>
        </Link>
      </motion.span>

      <IconButton
        active={liked}
        bump={likeBump}
        impact="like"
        icon={likeIcon}
        label={likeLabel}
        onClick={onLike}
        ariaLabel="Like"
        reduceMotion={rm}
      />
      <IconButton
        icon={ICON_COMMENT}
        impact="light"
        label={commentLabel}
        onClick={onComment}
        ariaLabel="Comments"
        reduceMotion={rm}
      />
      <IconButton
        icon={ICON_SHARE}
        impact="light"
        label="Share"
        onClick={onShare}
        ariaLabel="Share"
        reduceMotion={rm}
      />
      {onSupport && (
        <SupportIconButton
          onClick={onSupport}
          disabled={supportDisabled}
          loading={supportLoading}
          balance={balance}
          supportCount={supportCount}
          showStarBurst={showStarBurst}
          insufficientAlert={insufficientAlert}
          reduceMotion={rm}
        />
      )}
      {giftSlot}
      <IconButton
        active={saved}
        bump={saveBump}
        impact="default"
        icon={bookmarkIcon}
        label={saved ? "Saved" : "Save"}
        onClick={onSave}
        ariaLabel={saved ? "Remove from saved" : "Save video"}
        reduceMotion={rm}
      />
    </div>
  )
}

const SupportIconButton = memo(function SupportIconButton({
  onClick,
  disabled,
  loading,
  balance,
  supportCount,
  showStarBurst,
  insufficientAlert,
  reduceMotion,
}: {
  onClick: () => void
  disabled?: boolean
  loading?: boolean
  balance?: number | null
  supportCount?: number
  showStarBurst?: boolean
  insufficientAlert?: boolean
  reduceMotion: boolean
}) {
  const isDisabled = disabled || loading
  const insufficientCoins = typeof balance === "number" && balance < 100 && balance >= 0
  const title = insufficientCoins
    ? "Not enough coins"
    : isDisabled
      ? "Need 100+ coins to support"
      : "Support creator (100 coins)"
  return (
    <div className="flex flex-col items-center gap-1">
      <style>{`
        @keyframes tsStarBurst {
          0% { transform: scale(0.92); opacity: 0.88; }
          45% { transform: scale(1.26); opacity: 1; }
          100% { transform: scale(1); opacity: 0.98; }
        }
      `}</style>
      <motion.button
        type="button"
        whileTap={isDisabled || reduceMotion ? undefined : { scale: 0.93, opacity: 0.92 }}
        transition={instantTapSpring}
        onClick={onClick}
        disabled={isDisabled}
        className={[
          "ts-glow-hover flex touch-manipulation flex-col items-center gap-1 rounded-2xl px-2 py-2 text-white/85 transition-[background-color,box-shadow] duration-200 ease-out hover:bg-white/5 active:brightness-110 ts-focus-ring",
          isDisabled ? "cursor-not-allowed opacity-60" : "",
        ].join(" ")}
        aria-label="Support (100 coins)"
        title={title}
      >
        <motion.div
          className="ts-glass-pill grid h-11 w-11 place-items-center rounded-2xl ring-1 ring-white/[0.06]"
          animate={
            showStarBurst && !reduceMotion
              ? { scale: [1, 1.12, 1] }
              : { scale: 1 }
          }
          transition={
            showStarBurst && !reduceMotion
              ? {
                  duration: 0.38,
                  times: [0, 0.42, 1],
                  ease: [
                    [0.25, 0.1, 0.25, 1],
                    [0.34, 1.15, 0.64, 1],
                  ],
                }
              : { duration: 0 }
          }
          style={{ willChange: "transform" }}
        >
          <span
            className="text-[18px]"
            style={showStarBurst ? { animation: "tsStarBurst 420ms cubic-bezier(0.22, 1, 0.36, 1)" } : undefined}
          >
            ⭐
          </span>
        </motion.div>
        <div className="text-[11px] font-semibold text-white/85">Support</div>
        {typeof supportCount === "number" && supportCount > 0 ? (
          <div className="text-[10px] tabular-nums text-white/60">
            {supportCount} ⭐
          </div>
        ) : (
          <div className="h-[14px]" />
        )}
      </motion.button>
      {insufficientAlert && (
        <div className="text-[10px] font-medium text-amber-400">Not enough coins</div>
      )}
    </div>
  )
})

const IconButton = memo(function IconButton({
  icon,
  label,
  active,
  bump,
  impact,
  onClick,
  ariaLabel,
  reduceMotion,
}: {
  icon: ReactNode
  label: string
  active?: boolean
  bump?: boolean
  impact: RailImpact
  onClick: () => void
  ariaLabel: string
  reduceMotion: boolean
}) {
  const showLabel = label.length > 0
  const tapScale = TAP_SCALE[impact]
  const bumpKeyframes = BUMP_KEYFRAMES[impact]
  const bumpTrans = BUMP_TRANSITION[impact]
  const labelLift = LABEL_LIFT[impact]

  return (
    <motion.button
      type="button"
      whileTap={reduceMotion ? undefined : { scale: tapScale, opacity: 0.94 }}
      transition={instantTapSpring}
      onClick={onClick}
      className={[
        "flex touch-manipulation flex-col items-center gap-1 rounded-2xl px-2 py-1.5 text-white/85 transition-[background-color,box-shadow] duration-200 ease-out hover:bg-white/5 active:brightness-110 ts-focus-ring",
        active && impact === "like"
          ? "bg-white/[0.08] shadow-[0_0_0_1px_rgba(236,72,153,0.28),0_8px_26px_-10px_rgba(236,72,153,0.45)]"
          : active
            ? "bg-white/[0.07] shadow-[0_0_0_1px_rgba(236,72,153,0.22),0_6px_20px_-8px_rgba(236,72,153,0.35)]"
            : "",
      ].join(" ")}
      aria-label={ariaLabel}
      aria-pressed={active === true ? true : undefined}
    >
      <motion.div
        className="ts-glass-pill grid h-11 w-11 place-items-center rounded-2xl ring-1 ring-white/[0.06]"
        animate={
          bump && !reduceMotion
            ? { scale: bumpKeyframes }
            : { scale: 1 }
        }
        transition={
          bump && !reduceMotion
            ? { ...bumpTrans, delay: impact === "like" ? 0.04 : 0.02 }
            : { duration: 0 }
        }
        style={{ willChange: "transform" }}
      >
        <span className="text-[18px]">{icon}</span>
      </motion.div>
      {showLabel ? (
        <motion.span
          className={[
            "max-w-[4.25rem] truncate text-center text-[11px] font-bold tabular-nums tracking-tight text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]",
            active ? "text-[var(--ts-accent)]" : "",
          ].join(" ")}
          animate={bump && !reduceMotion ? { y: labelLift } : { y: 0 }}
          transition={
            bump && !reduceMotion
              ? {
                  duration: impact === "like" ? 0.38 : 0.32,
                  times: [0, 0.32, 1],
                  ease: [
                    [0.25, 0.1, 0.25, 1],
                    [0.34, 1.12, 0.64, 1],
                  ],
                  delay: impact === "like" ? 0.05 : 0.03,
                }
              : { duration: 0 }
          }
          style={{ willChange: "transform" }}
        >
          {label}
        </motion.span>
      ) : (
        <div className="h-[14px]" />
      )}
    </motion.button>
  )
})

export default memo(ActionPanel)
