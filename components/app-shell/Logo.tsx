"use client"

import Link from "next/link"
import Image from "next/image"

export default function Logo() {
  return (
    <Link
      href="/"
      className="group flex shrink-0 items-center py-2 pr-3 transition duration-200 [filter:drop-shadow(0_0_8px_rgba(255,193,7,0.25))] hover:[filter:drop-shadow(0_0_16px_rgba(255,193,7,0.5))_drop-shadow(0_0_24px_rgba(236,72,153,0.3))] ts-focus-ring"
      aria-label="TalentStar — The Global Stage for Every Talent"
    >
      <Image
        src="/logo.png"
        alt="TalentStar"
        width={180}
        height={48}
        priority
        sizes="(max-width: 640px) 140px, (max-width: 1024px) 170px, 180px"
        className="h-[42px] min-h-[42px] w-auto max-w-[min(100%,200px)] object-contain object-left sm:h-[44px] md:h-[46px]"
      />
    </Link>
  )
}
