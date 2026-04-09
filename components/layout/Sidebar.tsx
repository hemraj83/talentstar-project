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
      aria-current={active ? "page" : undefined}
      onClick={() => pushRecent(item.href)}
      className={[
        "group relative flex items-center rounded-[var(--ts-radius-md)] transition-[background-color,opacity,color,box-shadow] duration-150 ease-out ts-focus-ring",
        collapsed ? "justify-center px-0.5 py-1.5" : "gap-2.5 px-1 py-1.5",
        active
          ? "bg-white/[0.07] text-white shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ts-accent)_32%,transparent)]"
          : "text-[var(--ts-text-2)] opacity-[0.92] hover:bg-white/[0.06] hover:opacity-100 hover:text-white",
      ].join(" ")}
    >
      <span
        className={[
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-[background-color,color,opacity] duration-150",
          active
            ? "ts-sidebar-active-bg text-[var(--ts-primary)]"
            : "text-white/75 group-hover:bg-white/[0.08] group-hover:text-white",
        ].join(" ")}
      >
        <Icon className="size-[16px] shrink-0" />
      </span>
      <span
        className={
          collapsed
            ? "sr-only"
            : "min-w-0 flex-1 truncate text-[13px] font-medium leading-tight"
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

  const collapsedW = 68
  const expandedW = 188
  const width = collapsed ? collapsedW : expandedW
  const recentText = recentItems.length > 0 ? recentItems.map((i) => i.label).join(" · ") : "\u00a0"

  return (
    <motion.aside
      className="hidden shrink-0 lg:block"
      initial={false}
      animate={{ width }}
      transition={
        widthTransitionEnabled
          ? { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
          : { duration: 0 }
      }
      suppressHydrationWarning
    >
      <div
        className="sticky z-10 max-h-[calc(100svh-var(--ts-header-height)-var(--ts-space-6))] overflow-y-auto overflow-x-hidden ts-scrollbar py-1"
        style={{ top: "calc(var(--ts-header-height) + var(--ts-space-3))" }}
      >
        <div className="ts-sidebar-surface flex flex-col gap-0.5">
        <div className="mb-0 flex items-center justify-between gap-1 px-0.5">
          <span className={collapsed ? "sr-only" : "ts-label-overline rounded-md px-1"}>
            Explore
          </span>
          <button
            type="button"
            onClick={toggle}
            className="rounded-lg p-1 text-white/50 transition-[background-color,opacity,color] duration-150 hover:bg-white/[0.07] hover:text-white/90"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            suppressHydrationWarning
          >
            {collapsed ? <FaChevronRight className="h-4 w-4" /> : <FaChevronLeft className="h-4 w-4" />}
          </button>
        </div>
        <nav className="flex flex-col gap-1">
          {primaryNav.map((it) => (
            <SidebarItem
              key={it.href}
              item={it}
              active={pathname === it.href}
              collapsed={collapsed}
            />
          ))}
        </nav>
        <div className="my-2 h-px bg-white/[0.08]" aria-hidden />
        <nav className="flex flex-col gap-1">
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
          <div className="my-2 h-px bg-white/[0.08]" aria-hidden />
          <div className="ts-label-overline px-1.5">Recent</div>
          <p className="min-h-[1rem] px-1.5 text-[11px] leading-relaxed text-white/50">{recentText}</p>
        </div>
        </div>
      </div>
    </motion.aside>
  )
}
