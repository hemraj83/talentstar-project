"use client"

import Link from "next/link"
import { FaBookmark, FaComment, FaHeart, FaShare } from "react-icons/fa"

export default function ActionPanel({
  creatorHandle,
  liked,
  likes,
  comments,
  saved,
  onLike,
  onComment,
  onShare,
  onSave,
  onSupport,
  supportDisabled,
  supportLoading,
  balance,
  supportCount,
  showStarBurst,
  insufficientAlert,
}: {
  creatorHandle: string
  liked: boolean
  likes: number
  comments: number
  saved: boolean
  onLike: () => void
  onComment: () => void
  onShare: () => void
  onSave: () => void
  onSupport?: () => void
  supportDisabled?: boolean
  supportLoading?: boolean
  balance?: number | null
  supportCount?: number
  showStarBurst?: boolean
  insufficientAlert?: boolean
}) {
  return (
    <div className="pointer-events-auto absolute right-2 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-3 sm:right-3">
      <Link
        href={`/profile/${creatorHandle}`}
        className="ts-glow-hover grid h-12 w-12 place-items-center overflow-hidden rounded-2xl bg-white/5 ring-1 ring-white/10 hover:bg-white/10 ts-focus-ring"
        aria-label="Creator profile"
      >
        <span className="text-xs font-extrabold text-white">
          {creatorHandle.slice(0, 2).toUpperCase()}
        </span>
      </Link>

      <IconButton
        active={liked}
        icon={<FaHeart className={liked ? "text-[var(--ts-accent)]" : ""} />}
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
      <IconButton
        active={saved}
        icon={<FaBookmark className={saved ? "text-white" : ""} />}
        label={0}
        onClick={onSave}
        ariaLabel="Save"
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
  const canSupport = typeof balance === "number" && balance >= 100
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
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-black/35 ring-1 ring-white/10">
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
  onClick,
  ariaLabel,
}: {
  icon: React.ReactNode
  label: number
  active?: boolean
  onClick: () => void
  ariaLabel: string
}) {
  return (
    <button
      onClick={onClick}
      className={[
        "ts-glow-hover flex flex-col items-center gap-1 rounded-2xl px-2 py-2 text-white/85 transition hover:bg-white/5 ts-focus-ring",
        active ? "bg-white/5 ring-1 ring-white/10" : "",
      ].join(" ")}
      aria-label={ariaLabel}
    >
      <div className="grid h-11 w-11 place-items-center rounded-2xl bg-black/35 ring-1 ring-white/10">
        <span className="text-[18px]">{icon}</span>
      </div>
      {label ? (
        <div className="text-[11px] font-semibold tabular-nums text-white/85">
          {label}
        </div>
      ) : (
        <div className="h-[14px]" />
      )}
    </button>
  )
}

