"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { FaBookmark, FaComment, FaHeart, FaShare } from "react-icons/fa"

export default function ActionPanel({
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
  /** Seed creators use `/creator/c1`; Firestore users use `/profile/handle`. */
  profileHref: string
  creatorHandle: string
  liked: boolean
  likes: number
  comments: number
  saved: boolean
  /** Brief scale animation on save toggle (TikTok-style feedback). */
  saveBump?: boolean
  likeBump?: boolean
  onLike: () => void
  onComment: () => void
  onShare: () => void
  onSave: () => void
  /** Shorts: rail gift button (opens tip modal). */
  giftSlot?: ReactNode
  onSupport?: () => void
  supportDisabled?: boolean
  supportLoading?: boolean
  balance?: number | null
  supportCount?: number
  showStarBurst?: boolean
  insufficientAlert?: boolean
}) {
  return (
    <div className="pointer-events-auto absolute right-2 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-3.5 sm:right-3 sm:gap-4">
      <style>{`
        @keyframes tsActionPop {
          0% { transform: scale(1); }
          40% { transform: scale(1.18); }
          100% { transform: scale(1); }
        }
      `}</style>
      <Link
        href={profileHref}
        className="ts-glow-hover ts-glass-pill grid h-12 w-12 place-items-center overflow-hidden rounded-2xl hover:bg-white/[0.07] ts-focus-ring"
        aria-label="Creator profile"
      >
        <span className="text-xs font-extrabold text-white">
          {creatorHandle.slice(0, 2).toUpperCase()}
        </span>
      </Link>

      <IconButton
        active={liked}
        bump={likeBump}
        icon={<FaHeart className={liked ? "drop-shadow-[0_0_10px_rgba(236,72,153,0.45)]" : ""} style={liked ? { color: "var(--ts-accent)" } : undefined} />}
        label={likes}
        onClick={onLike}
        ariaLabel="Like"
      />
      <IconButton
        icon={<FaComment />}
        label={comments}
        onClick={onComment}
        ariaLabel="Comments"
      />
      <IconButton icon={<FaShare />} label={0} onClick={onShare} ariaLabel="Share" />
      {onSupport && (
        <SupportIconButton
          onClick={onSupport}
          disabled={supportDisabled}
          loading={supportLoading}
          balance={balance}
          supportCount={supportCount}
          showStarBurst={showStarBurst}
          insufficientAlert={insufficientAlert}
        />
      )}
      {giftSlot}
      <IconButton
        active={saved}
        bump={saveBump}
        icon={
          <FaBookmark
            className={saved ? "text-[var(--ts-accent)] drop-shadow-[0_0_8px_rgba(236,72,153,0.4)]" : ""}
            style={saved ? { fill: "currentColor" } : undefined}
          />
        }
        label={saved ? "Saved" : 0}
        onClick={onSave}
        ariaLabel={saved ? "Remove from saved" : "Save video"}
      />
    </div>
  )
}

function SupportIconButton({
  onClick,
  disabled,
  loading,
  balance,
  supportCount,
  showStarBurst,
  insufficientAlert,
}: {
  onClick: () => void
  disabled?: boolean
  loading?: boolean
  balance?: number | null
  supportCount?: number
  showStarBurst?: boolean
  insufficientAlert?: boolean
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
          0% { transform: scale(0.9); opacity: 0.8; filter: drop-shadow(0 0 0 rgba(255,193,7,0)); }
          50% { transform: scale(1.4); opacity: 1; filter: drop-shadow(0 0 12px rgba(255,193,7,0.8)); }
          100% { transform: scale(1); opacity: 0.95; filter: drop-shadow(0 0 6px rgba(255,193,7,0.4)); }
        }
      `}</style>
      <button
        onClick={onClick}
        disabled={isDisabled}
        className={[
          "ts-glow-hover flex flex-col items-center gap-1 rounded-2xl px-2 py-2 text-white/85 transition hover:bg-white/5 ts-focus-ring",
          isDisabled ? "opacity-60 cursor-not-allowed" : "",
        ].join(" ")}
        aria-label="Support (100 coins)"
        title={title}
      >
        <div className="ts-glass-pill grid h-11 w-11 place-items-center rounded-2xl">
          <span
            className="text-[18px]"
            style={showStarBurst ? { animation: "tsStarBurst 400ms ease-out" } : undefined}
          >
            ⭐
          </span>
        </div>
        <div className="text-[11px] font-semibold text-white/85">Support</div>
        {typeof supportCount === "number" && supportCount > 0 ? (
          <div className="text-[10px] tabular-nums text-white/60">
            {supportCount} ⭐
          </div>
        ) : (
          <div className="h-[14px]" />
        )}
      </button>
      {insufficientAlert && (
        <div className="text-[10px] font-medium text-amber-400">
          Not enough coins
        </div>
      )}
    </div>
  )
}

function IconButton({
  icon,
  label,
  active,
  bump,
  onClick,
  ariaLabel,
}: {
  icon: React.ReactNode
  label: number | string
  active?: boolean
  /** Play a short pop animation (e.g. after save). */
  bump?: boolean
  onClick: () => void
  ariaLabel: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "ts-glow-hover flex flex-col items-center gap-1 rounded-2xl px-2 py-2 text-white/85 transition hover:bg-white/5 ts-focus-ring",
        active ? "bg-white/5 ring-1 ring-[var(--ts-accent)]/25" : "",
      ].join(" ")}
      aria-label={ariaLabel}
      aria-pressed={active === true ? true : undefined}
    >
      <div
        className={[
          "ts-glass-pill grid h-11 w-11 place-items-center rounded-2xl transition-transform duration-300 ease-out",
          bump ? "scale-110 [animation:tsActionPop_0.45s_cubic-bezier(0.22,1,0.36,1)]" : "",
        ].join(" ")}
      >
        <span className="text-[18px]">{icon}</span>
      </div>
      {label !== 0 && label !== "" ? (
        <div
          className={[
            "text-[11px] font-bold tabular-nums tracking-tight text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]",
            active ? "text-[var(--ts-accent)]" : "",
          ].join(" ")}
        >
          {label}
        </div>
      ) : (
        <div className="h-[14px]" />
      )}
    </button>
  )
}

