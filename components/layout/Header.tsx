"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  FaBars,
  FaBolt,
  FaBroadcastTower,
  FaChartBar,
  FaMagic,
  FaTrophy,
  FaUpload,
} from "react-icons/fa"
import Logo from "@/components/app-shell/Logo"
import { useAuthOptional } from "@/components/providers/AuthProvider"
import { useStartPanel } from "@/components/layout/start-panel-context"
import NotificationBell from "@/components/app-shell/NotificationBell"
import WalletBadge from "@/components/app-shell/WalletBadge"
import LocaleSwitcher from "@/components/app-shell/LocaleSwitcher"
import ThemeToggle from "@/components/app-shell/ThemeToggle"
import SmartSearch from "@/components/search/SmartSearch"
const ProfileMenu = dynamic(() => import("@/components/layout/ProfileMenu"), {
  loading: () => (
    <div
      className="w-64 rounded-xl border border-[var(--ts-border-card)] bg-[var(--ts-bg-card)] p-2 shadow-2xl backdrop-blur-xl"
      aria-hidden
    >
      <div className="h-[4.25rem] rounded-lg ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
      <nav className="mt-2 flex flex-col gap-0.5 px-0.5" aria-hidden>
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="h-9 rounded-lg ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
        ))}
      </nav>
    </div>
  ),
})

function QuickAction() {
  const pathname = usePathname() ?? ""
  if (pathname.startsWith("/live")) {
    return (
      <Link
        href="/live"
        className="hidden items-center gap-2 rounded-[var(--ts-radius)] bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-500/20 transition hover:opacity-95 sm:inline-flex"
      >
        <FaBroadcastTower className="h-4 w-4" />
        Go Live
      </Link>
    )
  }
  if (pathname.startsWith("/battle")) {
    return (
      <Link
        href="/battle/match"
        className="hidden items-center gap-2 rounded-[var(--ts-radius)] bg-gradient-to-r from-amber-600 to-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 sm:inline-flex"
      >
        <FaBolt className="h-4 w-4" />
        Battle
      </Link>
    )
  }
  return (
    <Link
      href="/upload"
      className="inline-flex items-center gap-2 rounded-[var(--ts-radius)] ts-btn-gradient px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[var(--ts-primary)]/25 transition hover:opacity-95 ts-focus-ring"
    >
      <FaUpload className="h-4 w-4" />
      <span className="hidden sm:inline">Upload</span>
    </Link>
  )
}

function avatarLabel(name: string | null | undefined, email: string | null | undefined) {
  const n = (name ?? email ?? "").trim()
  if (!n) return "TS"
  const parts = n.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase()
  return n.slice(0, 2).toUpperCase()
}

export default function Header() {
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement | null>(null)
  const { open: startPanelOpen, toggle: toggleStartPanel } = useStartPanel()
  const auth = useAuthOptional()
  const user = auth?.user
  const authBusy = auth?.isLoading ?? true
  const showPicture = !authBusy && Boolean(user?.picture)
  const showInitials = !authBusy && Boolean(user) && !user?.picture
  const avatarText = showInitials ? avatarLabel(user?.name, user?.email) : "TS"
  const avatarSrLabel = user?.name ?? user?.email ?? "Account"

  const closeProfile = useCallback(() => setProfileOpen(false), [])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!profileRef.current?.contains(e.target as Node)) setProfileOpen(false)
    }
    document.addEventListener("mousedown", onDoc)
    return () => document.removeEventListener("mousedown", onDoc)
  }, [])

  return (
    <header className="ts-chrome-header sticky top-0 z-50 overflow-visible border-b border-[var(--ts-header-border)]">
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px ts-premium-divider"
        aria-hidden
      />
      <div className="relative mx-auto flex min-h-[var(--ts-header-height)] w-full max-w-[var(--ts-layout-max)] items-center gap-4 overflow-visible px-4 sm:gap-5 sm:px-5 lg:gap-6 lg:px-6">
        <div className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={toggleStartPanel}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ts-radius)] text-[var(--ts-text)] ring-1 ring-[var(--ts-border-muted)] transition hover:bg-[var(--ts-surface-hover)] ts-focus-ring ts-pressable"
            title="Menu"
            aria-label={startPanelOpen ? "Close menu" : "Open menu"}
            data-expanded={startPanelOpen ? "true" : "false"}
            aria-controls="start-panel"
          >
            <FaBars className="h-[22px] w-[22px]" aria-hidden />
          </button>
          <Logo />
        </div>

        <div className="hidden min-w-0 flex-1 md:flex md:justify-center">
          <SmartSearch />
        </div>

        <div className="flex flex-1 items-center justify-end gap-2 overflow-visible sm:gap-3 md:flex-none">
          <div className="md:hidden">
            <Link
              href="/categories"
              className="rounded-[var(--ts-radius)] border border-[var(--ts-border-card)] bg-[var(--ts-surface-muted)] px-3 py-2 text-xs font-semibold text-[var(--ts-text-2)] ts-pressable"
            >
              Search
            </Link>
          </div>
          <ThemeToggle />
          <LocaleSwitcher />
          <WalletBadge />
          <NotificationBell />
          <Link
            href="/brand/dashboard"
            className="hidden items-center gap-2 rounded-[var(--ts-radius)] px-2 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-[var(--ts-surface-muted)] hover:text-[var(--ts-text)] xl:inline-flex ts-pressable"
            title="Brand Dashboard"
          >
            <FaChartBar className="h-4 w-4" />
          </Link>
          <Link
            href="/leaderboard/ai"
            className="hidden items-center gap-2 rounded-[var(--ts-radius)] px-2 py-2 text-sm font-semibold text-amber-200/95 ring-1 ring-amber-400/35 transition hover:bg-amber-500/15 xl:inline-flex ts-pressable"
          >
            <FaTrophy className="h-4 w-4" />
          </Link>
          <Link
            href="/studio/ai"
            className="hidden items-center gap-2 rounded-[var(--ts-radius)] px-2 py-2 text-sm font-semibold text-violet-200/95 ring-1 ring-violet-400/35 transition hover:bg-violet-500/15 lg:inline-flex ts-pressable"
          >
            <FaMagic className="h-4 w-4" />
          </Link>
          <QuickAction />
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-[var(--ts-radius)] bg-[var(--ts-surface-muted)] ring-1 ring-[var(--ts-border-card)] transition hover:bg-[var(--ts-surface-hover)] hover:ring-[var(--ts-primary)]/25 ts-focus-ring ts-pressable"
              aria-label="Account menu"
              aria-haspopup="menu"
              data-expanded={profileOpen ? "true" : "false"}
            >
              <div className="relative h-full w-full overflow-hidden rounded-[inherit]">
                {showPicture && user?.picture ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.picture}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : null}
                <div
                  className={
                    showPicture && user?.picture
                      ? "sr-only flex h-full w-full items-center justify-center text-sm font-semibold text-[var(--ts-text)]"
                      : "flex h-full w-full items-center justify-center"
                  }
                >
                  {authBusy ? (
                    <span className="h-5 w-5 rounded-full bg-[var(--ts-border-card)] animate-pulse" aria-hidden />
                  ) : (
                    <span className="text-sm font-semibold text-[var(--ts-text)]">
                      {showPicture && user?.picture ? avatarSrLabel : avatarText}
                    </span>
                  )}
                </div>
              </div>
            </button>
            <div
              className={
                profileOpen
                  ? "absolute right-0 top-full z-[70] mt-2 w-64 opacity-100 transition-opacity duration-200 ease-out"
                  : "pointer-events-none invisible absolute right-0 top-full z-[70] mt-2 w-64 opacity-0 transition-opacity duration-200 ease-out"
              }
              aria-hidden={!profileOpen}
            >
              <ProfileMenu onClose={closeProfile} />
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
