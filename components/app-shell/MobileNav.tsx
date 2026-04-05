"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { mobileBottomNav } from "@/components/app-shell/nav"

export default function MobileNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-[55] border-t border-white/[0.08] bg-[color-mix(in_srgb,var(--ts-bg)_78%,transparent)] backdrop-blur-2xl backdrop-saturate-150 lg:hidden">
      <div className="mx-auto flex w-full max-w-[var(--ts-layout-max)] items-center justify-around gap-0.5 px-2 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:gap-1 sm:px-4 sm:py-3">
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
