"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { primaryNav, secondaryNav, type NavItem } from "@/components/app-shell/nav"

function SidebarItem({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      title={item.label}
      className={[
        "group relative flex items-center justify-center rounded-[var(--ts-radius)] py-3 transition-all duration-200 ease-out ts-focus-ring",
        active
          ? "bg-white/10 text-white before:absolute before:left-0 before:top-1/2 before:h-5 before:w-0.5 before:-translate-y-1/2 before:rounded-r before:bg-[var(--ts-primary)] before:content-['']"
          : "text-[var(--ts-text-2)] hover:bg-white/5 hover:text-white",
      ].join(" ")}
    >
      <span
        className={[
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all duration-200",
          active
            ? "ts-sidebar-active-bg text-[var(--ts-primary)]"
            : "group-hover:scale-105",
        ].join(" ")}
      >
        <Icon className="text-[20px]" />
      </span>
      {/* Label on hover */}
      <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[var(--ts-bg-2)] px-3 py-2 text-sm font-medium text-white shadow-xl group-hover:block">
        {item.label}
      </span>
    </Link>
  )
}

export default function LeftSidebar() {
  const pathname = usePathname()

  return (
    <aside className="hidden w-[72px] shrink-0 lg:block">
      <div className="sticky top-[65px] flex flex-col gap-1 py-2">
        <nav className="flex flex-col gap-0.5">
          {primaryNav.map((it) => (
            <SidebarItem
              key={it.href}
              item={it}
              active={pathname === it.href}
            />
          ))}
        </nav>
        <div className="my-2 h-px bg-white/10" aria-hidden />
        <nav className="flex flex-col gap-0.5">
          {secondaryNav.map((it) => (
            <SidebarItem
              key={it.href}
              item={it}
              active={pathname === it.href}
            />
          ))}
        </nav>
      </div>
    </aside>
  )
}
