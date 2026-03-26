"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const links = [
  { href: "/wallet", label: "Overview" },
  { href: "/wallet/transactions", label: "History" },
  { href: "/wallet/deposit", label: "Deposit" },
  { href: "/wallet/withdraw", label: "Withdraw" },
  { href: "/wallet/earnings", label: "Analytics" },
  { href: "/wallet/security", label: "Security" },
] as const

export default function WalletSubnav() {
  const pathname = usePathname()
  return (
    <nav className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
      {links.map(({ href, label }) => {
        const active =
          href === "/wallet"
            ? pathname === "/wallet"
            : pathname === href || pathname.startsWith(`${href}/`)
        return (
          <Link
            key={href}
            href={href}
            className={[
              "rounded-xl px-4 py-2 text-sm font-semibold transition ts-focus-ring",
              active
                ? "bg-[var(--ts-accent)]/25 text-white ring-1 ring-[var(--ts-accent)]/40"
                : "text-white/70 hover:bg-white/5 hover:text-white",
            ].join(" ")}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
