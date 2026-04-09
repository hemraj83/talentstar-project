"use client"

import Link from "next/link"
import { FaArrowLeft, FaTrophy } from "react-icons/fa"
import PageContainer from "@/components/layout/PageContainer"

const HIGHLIGHTS = [
  "1v1 Battles",
  "Weekly Challenges",
  "Global Leaderboards",
  "Rewards & Monetization",
] as const

/**
 * MVP “Coming Soon” hub — positions Competitions as the unified future feature
 * (battles, challenges, tournaments) without live product surface yet.
 */
export default function ComingSoonContent() {
  return (
    <PageContainer className="px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-[var(--ts-text-2)] transition hover:text-white ts-focus-ring rounded-lg"
        >
          <FaArrowLeft className="h-3.5 w-3.5 opacity-80" aria-hidden />
          Back to Home
        </Link>

        <header className="mb-10 text-center sm:mb-12 sm:text-left">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300/90">Roadmap</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Upcoming Features
          </h1>
          <p className="mx-auto mt-4 max-w-[52ch] text-base leading-relaxed text-[var(--ts-text-2)] sm:mx-0">
            We are building powerful tools to help creators compete, grow, and earn.
          </p>
        </header>

        <article
          className={[
            "group relative overflow-hidden rounded-[var(--ts-card-radius)] p-[1px]",
            "shadow-[0_20px_60px_-20px_rgba(124,58,237,0.35),0_12px_40px_-24px_rgba(249,115,22,0.2)]",
            "transition-[transform,box-shadow] duration-300 ease-out",
            "hover:-translate-y-1 hover:shadow-[0_28px_70px_-18px_rgba(124,58,237,0.45),0_16px_48px_-20px_rgba(249,115,22,0.28)]",
            "motion-reduce:transform-none motion-reduce:transition-none",
          ].join(" ")}
        >
          <div
            className="absolute inset-0 bg-gradient-to-br from-violet-600/50 via-fuchsia-600/25 to-orange-500/40 opacity-90"
            aria-hidden
          />
          <div
            className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-orange-400/20 blur-3xl transition-opacity duration-300 group-hover:opacity-100"
            aria-hidden
          />
          <div
            className="absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-violet-500/25 blur-3xl transition-opacity duration-300 group-hover:opacity-100"
            aria-hidden
          />

          <div className="relative rounded-[calc(var(--ts-card-radius)-1px)] border border-white/[0.08] bg-[var(--ts-bg-card)]/95 p-6 backdrop-blur-xl sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/30 to-orange-500/20 text-violet-200 ring-1 ring-white/10">
                  <FaTrophy className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                    Competitions &amp; Challenges
                  </h2>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-100/95">
                Coming Soon
              </span>
            </div>

            <p className="mt-6 text-sm leading-relaxed text-white/80 sm:text-[15px]">
              Participate in viral challenges, 1v1 battles, and global tournaments. Win rewards, gain
              visibility, and grow your fanbase.
            </p>

            <ul className="mt-6 space-y-2.5 border-t border-white/[0.06] pt-6 text-sm text-white/85">
              {HIGHLIGHTS.map((line) => (
                <li key={line} className="flex gap-2.5">
                  <span className="mt-0.5 shrink-0 text-orange-300/90" aria-hidden>
                    •
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <span className="inline-flex rounded-lg bg-gradient-to-r from-violet-600/35 to-orange-500/25 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white ring-1 ring-white/15">
                Earn &amp; Compete
              </span>
              <p className="text-xs text-[var(--ts-text-2)]">
                Battles, weekly challenges, and tournaments — one place when we launch.
              </p>
            </div>
          </div>
        </article>
      </div>
    </PageContainer>
  )
}
