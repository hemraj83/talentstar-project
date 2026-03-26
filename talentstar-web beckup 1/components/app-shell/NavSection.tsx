"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { NavItem } from "@/components/app-shell/nav"

export default function NavSection({
  title,
  items,
}: {
  title: string
  items: NavItem[]
}) {
  const pathname = usePathname()

  return (
    <div>
      <div className="px-2 pb-2 text-xs font-semibold tracking-wide text-white/60">
        {title}
      </div>
      <nav className="space-y-1">
        {items.map((it) => {
          const active = pathname === it.href
          const Icon = it.icon
          return (
            <Link
              key={it.href}
              href={it.href}
              className={[
                "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ts-focus-ring",
                active
                  ? "bg-white/7 text-white ring-1 ring-white/10"
                  : "text-white/75 hover:bg-white/5 hover:text-white",
              ].join(" ")}
            >
              <Icon
                className={[
                  "text-[14px] transition",
                  active ? "text-[var(--ts-accent)]" : "text-white/45 group-hover:text-white/70",
                ].join(" ")}
              />
              <span className="font-medium">{it.label}</span>
            </Link>
          )
        })}
      </nav>
    </div>
  )
}

