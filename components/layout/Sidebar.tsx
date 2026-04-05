"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { FaChevronLeft, FaChevronRight } from "react-icons/fa"
import { motion } from "framer-motion"
import { primaryNav, secondaryNav, type NavItem } from "@/components/app-shell/nav"
import { useSidebarLayout } from "@/hooks/useSidebarLayout"

const RECENT_KEY = "talentstar-nav-recent"

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    if (!raw) return []
    const p = JSON.parse(raw) as unknown
    return Array.isArray(p) ? p.filter((x): x is string => typeof x === "string").slice(0, 5) : []
  } catch {
    return []
  }
}

function pushRecent(href: string) {
  try {
    const prev = readRecent().filter((x) => x !== href)
    localStorage.setItem(RECENT_KEY, JSON.stringify([href, ...prev].slice(0, 5)))
  } catch {
    /* ignore */
  }
}

function SidebarItem({ item, active, collapsed }: { item: NavItem; active: boolean; collapsed: boolean }) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      title={item.label}
      onClick={() => pushRecent(item.href)}
      className={[
        "group relative flex items-center rounded-[var(--ts-radius)] py-2 transition-all duration-200 ease-out ts-focus-ring",
        collapsed ? "justify-center px-0" : "gap-2 px-1.5",
        active
          ? "bg-white/10 text-white shadow-[0_10px_26px_-18px_rgba(236,72,153,0.65)] before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-r before:bg-[var(--ts-primary)] before:content-['']"
          : "text-[var(--ts-text-2)] hover:bg-white/5 hover:text-white",
      ].join(" ")}
    >
      <span
        className={[
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-all duration-200",
          active
            ? "ts-sidebar-active-bg text-[var(--ts-primary)]"
            : "group-hover:scale-105 group-hover:rotate-[3deg]",
        ].join(" ")}
      >
        <Icon className="text-[18px]" />
      </span>
      <span
        className={
          collapsed
            ? "sr-only"
            : "min-w-0 flex-1 truncate text-sm font-medium"
        }
      >
        {item.label}
      </span>
      <span
        className={
          collapsed
            ? "pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[var(--ts-bg-2)] px-3 py-2 text-sm font-medium text-white shadow-xl group-hover:block"
            : "hidden"
        }
        aria-hidden={!collapsed}
      >
        {item.label}
      </span>
    </Link>
  )
}

export default function Sidebar() {
  const pathname = usePathname()
  const { effectiveCollapsed: collapsed, toggle, widthTransitionEnabled } = useSidebarLayout()
  const [recent, setRecent] = useState<string[]>([])

  useEffect(() => {
    setRecent(readRecent())
  }, [pathname])

  const recentItems = recent
    .map((href) => primaryNav.find((n) => n.href === href) ?? secondaryNav.find((n) => n.href === href))
    .filter(Boolean) as NavItem[]

  const collapsedW = 72
  const expandedW = 200
  const width = collapsed ? collapsedW : expandedW
  const recentText = recentItems.length > 0 ? recentItems.map((i) => i.label).join(" · ") : "\u00a0"

  return (
    <motion.aside
      className="hidden shrink-0 lg:block"
      initial={false}
      animate={{ width }}
      transition={
        widthTransitionEnabled
          ? { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
          : { duration: 0 }
      }
    >
      <div className="sticky top-[65px] flex flex-col gap-0.5 py-1.5">
        <div className="mb-0.5 flex items-center justify-between gap-1 px-0.5">
          <span
            className={
              collapsed
                ? "sr-only"
                : "rounded-md px-1.5 text-[10px] font-bold uppercase tracking-wider text-white/35"
            }
          >
            Explore
          </span>
          <button
            type="button"
            onClick={toggle}
            className="rounded-lg p-1.5 text-white/45 transition hover:bg-white/10 hover:text-white"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <FaChevronRight className="h-4 w-4" /> : <FaChevronLeft className="h-4 w-4" />}
          </button>
        </div>
        <nav className="flex flex-col gap-0.5">
          {primaryNav.map((it) => (
            <SidebarItem
              key={it.href}
              item={it}
              active={pathname === it.href}
              collapsed={collapsed}
            />
          ))}
        </nav>
        <div className="my-1.5 h-px bg-white/10" aria-hidden />
        <nav className="flex flex-col gap-0.5">
          {secondaryNav.map((it) => (
            <SidebarItem
              key={it.href}
              item={it}
              active={pathname === it.href}
              collapsed={collapsed}
            />
          ))}
        </nav>
        <div
          className={collapsed ? "pointer-events-none max-h-0 overflow-hidden opacity-0" : "mt-0 opacity-100"}
          aria-hidden={collapsed}
        >
          <div className="my-1.5 h-px bg-white/10" aria-hidden />
          <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-white/35">
            Recent
          </div>
          <p className="min-h-[1rem] px-1.5 text-[11px] text-white/45">{recentText}</p>
        </div>
      </div>
    </motion.aside>
  )
}
