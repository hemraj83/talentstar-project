"use client"

import Link from "next/link"
import { FaChartBar, FaMagic, FaSearch, FaTrophy, FaUpload } from "react-icons/fa"
import Logo from "@/components/app-shell/Logo"
import NotificationBell from "@/components/app-shell/NotificationBell"
import WalletBadge from "@/components/app-shell/WalletBadge"
import LocaleSwitcher from "@/components/app-shell/LocaleSwitcher"

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/5 bg-[var(--ts-bg)]/90 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-[1600px] items-center gap-6 px-5 py-4 md:px-6">
        <div className="flex min-w-0 shrink-0 items-center">
          <Logo />
        </div>

        <div className="flex flex-1 items-center justify-center px-4">
          <div className="flex w-full max-w-xl items-center gap-3 rounded-[var(--ts-radius)] border border-white/10 bg-white/5 px-4 py-2.5 transition focus-within:border-[var(--ts-primary)]/30 focus-within:ring-2 focus-within:ring-[var(--ts-primary)]/20">
            <FaSearch className="h-4 w-4 shrink-0 text-[var(--ts-text-2)]" />
            <input
              type="search"
              className="w-full bg-transparent text-sm text-white placeholder:text-[var(--ts-text-2)] focus:outline-none"
              placeholder="Search creators, talents, categories..."
              aria-label="Search"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <LocaleSwitcher />
          <WalletBadge />
          <NotificationBell />
          <Link
            href="/brand/dashboard"
            className="inline-flex items-center gap-2 rounded-[var(--ts-radius)] px-3 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-white/5 hover:text-[var(--ts-text)]"
            title="Brand Dashboard"
          >
            <FaChartBar className="h-4 w-4" />
            <span className="hidden md:inline">Brand</span>
          </Link>
          <Link
            href="/creator/campaigns"
            className="inline-flex items-center gap-2 rounded-[var(--ts-radius)] px-3 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-white/5 hover:text-[var(--ts-text)]"
            title="Campaigns"
          >
            <span className="hidden md:inline">Campaigns</span>
          </Link>
          <Link
            href="/limitless-leaderboard"
            className="inline-flex items-center gap-1.5 rounded-[var(--ts-radius)] px-2 py-2 text-xs font-medium text-orange-200/90 transition hover:bg-orange-500/10 hover:text-orange-100 sm:gap-2 sm:px-3 sm:text-sm"
            title="Limitless Talent leaderboard"
          >
            Limitless
          </Link>
          <Link
            href="/leaderboard/ai"
            className="inline-flex items-center gap-2 rounded-[var(--ts-radius)] px-2.5 py-2 text-sm font-semibold text-amber-200/95 ring-1 ring-amber-400/35 transition hover:bg-amber-500/15 hover:text-white ts-focus-ring"
            title="AI Creator Leaderboard"
          >
            <FaTrophy className="h-4 w-4" />
            <span className="hidden xl:inline">AI Top</span>
          </Link>
          <Link
            href="/studio/ai"
            className="inline-flex items-center gap-2 rounded-[var(--ts-radius)] px-3 py-2 text-sm font-semibold text-violet-200/95 ring-1 ring-violet-400/35 transition hover:bg-violet-500/15 hover:text-white ts-focus-ring"
            title="AI Creator Studio"
          >
            <FaMagic className="h-4 w-4" />
            <span className="hidden lg:inline">AI Studio</span>
          </Link>
          <Link
            href="/upload"
            className="inline-flex items-center gap-2 rounded-[var(--ts-radius)] ts-btn-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[var(--ts-primary)]/25 transition hover:opacity-95 hover:shadow-[var(--ts-primary)]/30 ts-focus-ring"
          >
            <FaUpload className="h-4 w-4" />
            <span className="hidden sm:inline">Upload</span>
          </Link>
          <Link
            href="/profile/talentkid"
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-[var(--ts-radius)] bg-white/5 ring-1 ring-white/10 transition hover:bg-white/10 ts-focus-ring"
            aria-label="Profile"
          >
            <span className="text-sm font-semibold text-white">TS</span>
          </Link>
        </div>
      </div>
    </header>
  )
}
