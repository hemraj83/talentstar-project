"use client"

import Link from "next/link"
import type { ReactNode } from "react"

type Props = {
  title: string
  subtitle: string
  badge?: string
  accent: "gold" | "red" | "violet"
  cta: string
  href?: string
  onAction?: () => void
  disabled?: boolean
  icon?: ReactNode
}

const accents = {
  gold: "from-amber-950/80 via-[#1a1208] to-black border-amber-500/35 shadow-[0_0_40px_-8px_rgba(245,197,66,0.25)]",
  red: "from-rose-950/70 via-[#1a080c] to-black border-rose-500/40 shadow-[0_0_44px_-10px_rgba(239,68,68,0.35)]",
  violet: "from-violet-950/70 via-[#12081a] to-black border-violet-500/35 shadow-[0_0_40px_-8px_rgba(139,92,246,0.3)]",
}

const btnAccents = {
  gold: "bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black",
  red: "bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white",
  violet: "bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white",
}

export default function BattleCard({
  title,
  subtitle,
  badge,
  accent,
  cta,
  href,
  onAction,
  disabled,
  icon,
}: Props) {
  return (
    <div
      className={`relative flex h-full min-h-[220px] flex-col overflow-hidden rounded-2xl border bg-gradient-to-br p-5 transition-transform duration-300 hover:-translate-y-0.5 ${accents[accent]}`}
    >
      {badge ? (
        <span className="mb-2 inline-flex w-fit rounded-full border border-white/10 bg-black/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200/90">
          {badge}
        </span>
      ) : null}
      <div className="flex items-start gap-3">
        {icon ? <div className="text-2xl opacity-90">{icon}</div> : null}
        <div>
          <h3 className="text-lg font-extrabold tracking-tight text-white">{title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-white/55">{subtitle}</p>
        </div>
      </div>
      <div className="mt-5 flex-1" />
      {href ? (
        <Link
          href={href}
          className={`ts-focus-ring inline-flex w-full items-center justify-center rounded-xl px-4 py-3 text-center text-sm font-bold ${btnAccents[accent]}`}
        >
          {cta}
        </Link>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={onAction}
          className={`ts-focus-ring w-full rounded-xl px-4 py-3 text-sm font-bold ${btnAccents[accent]} disabled:opacity-40`}
        >
          {cta}
        </button>
      )}
    </div>
  )
}
