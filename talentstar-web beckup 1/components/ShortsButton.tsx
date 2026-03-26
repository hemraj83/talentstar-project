"use client"

import Link from "next/link"
import { FaFilm } from "react-icons/fa"

export default function ShortsButton() {
  return (
    <Link
      href="/shorts"
      className="group relative inline-flex items-center gap-2 overflow-hidden px-4 py-2.5 text-sm font-semibold text-white transition-all duration-300 ts-focus-ring hover:translate-y-[-1px]"
      style={{
        clipPath: "polygon(8% 0, 100% 0, 100% 92%, 92% 100%, 0 100%, 0 8%)",
        background:
          "linear-gradient(135deg, #ec4899 0%, #f43f5e 35%, #f97316 70%, #ea580c 100%)",
        boxShadow:
          "0 4px 14px rgba(236, 72, 153, 0.35), 0 0 0 1px rgba(255,255,255,0.08) inset",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow =
          "0 0 28px rgba(236, 72, 153, 0.5), 0 0 48px rgba(249, 115, 22, 0.25), 0 6px 20px rgba(0,0,0,0.3), 0 0 0 1px rgba(255,255,255,0.12) inset"
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow =
          "0 4px 14px rgba(236, 72, 153, 0.35), 0 0 0 1px rgba(255,255,255,0.08) inset"
      }}
    >
      <span className="relative z-10 flex items-center gap-2">
        <FaFilm className="text-[15px] opacity-95" />
        <span>Shorts</span>
      </span>
      {/* Glass highlight */}
      <span
        className="pointer-events-none absolute inset-0 z-0 opacity-20 group-hover:opacity-30"
        style={{
          clipPath: "polygon(8% 0, 100% 0, 100% 92%, 92% 100%, 0 100%, 0 8%)",
          background:
            "linear-gradient(160deg, rgba(255,255,255,0.5) 0%, transparent 45%)",
        }}
        aria-hidden
      />
    </Link>
  )
}
