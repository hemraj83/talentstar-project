"use client"

import type { ReactNode } from "react"

export default function PageContainer({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={["mx-auto w-full max-w-[1200px] px-4 md:px-6 lg:px-8", className ?? ""].join(" ")}>
      {children}
    </div>
  )
}

