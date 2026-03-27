"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { mobileBottomNav } from "@/components/app-shell/nav"

export default function MobileNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/5 bg-[var(--ts-bg)]/95 backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex max-w-[900px] items-center justify-around gap-1 px-4 py-3">
        {mobileBottomNav.map((it) => {
          const active = pathname === it.href
          const Icon = it.icon
          return (
            <Link
              key={it.href}
              href={it.href}
              className={[
                "flex flex-col items-center gap-1 rounded-[var(--ts-radius)] px-4 py-2.5 text-[11px] font-semibold transition ts-focus-ring",
                active
                  ? "text-[var(--ts-primary)]"
                  : "text-[var(--ts-text-2)] hover:text-white",
              ].join(" ")}
            >
              <Icon className="text-[18px]" />
              <span className="truncate">{it.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
