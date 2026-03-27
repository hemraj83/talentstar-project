"use client"

import Link from "next/link"
import { HomeSectionHeader } from "@/components/home/HomeSection"

/** Compact hero — capped height, does not fill the viewport. */
export default function HomeHeroBanner() {
  return (
    <div className="space-y-4">
      <HomeSectionHeader
        emoji="🌟"
        title="Welcome"
        subtitle="Scroll for recommendations, trending, live, battles, shorts, and more."
      />
      <Link
        href="/trending"
        className="group relative block w-full max-h-[250px] min-h-[180px] overflow-hidden rounded-2xl ring-1 ring-white/10 transition hover:ring-rose-500/30"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-rose-950/90 via-zinc-900 to-[#0a0a0b]" />
        <div className="absolute inset-0 max-h-[250px] bg-[radial-gradient(ellipse_at_20%_0%,rgba(244,63,94,0.35),transparent_55%)]" />
        <div className="relative z-[1] flex max-h-[250px] flex-col justify-center px-6 py-8 sm:px-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-300/90">TalentStar</p>
          <h1 className="mt-2 max-w-xl text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Discover talent worth watching
          </h1>
          <p className="mt-2 max-w-lg text-sm text-white/60">
            Every row below is separate — browse like YouTube with depth and variety.
          </p>
          <span className="mt-4 inline-flex w-fit rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/15 transition group-hover:bg-white/15">
            Trending →
          </span>
        </div>
      </Link>
    </div>
  )
}
