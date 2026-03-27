import type { ReactNode } from "react"

const ROW_GAP = "mt-10" /* 40px between rows */
const TITLE_TO_BODY = "space-y-4" /* 16px title block → content */

/**
 * One dashboard row — visually isolated (no merging with neighbors).
 */
export function HomeSection({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={`${ROW_GAP} w-full max-w-[1400px] ${className}`}>{children}</div>
}

export function HomeSectionHeader({
  title,
  subtitle,
  emoji,
  action,
}: {
  title: string
  subtitle?: string
  emoji?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className={TITLE_TO_BODY}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {emoji != null ? <span className="text-lg" aria-hidden>{emoji}</span> : null}
          <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">{title}</h2>
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {subtitle ? <p className="text-xs text-white/45 sm:text-sm">{subtitle}</p> : null}
    </div>
  )
}

/** 16:9 cards via MediumVideoCard / VideoHoverPreviewFrame; ~12px gaps for density */
export const homeVideoGridClass =
  "grid w-full max-w-[1400px] grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 lg:gap-3"
