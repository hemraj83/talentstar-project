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
    <div
      className={[
        "mx-auto w-full max-w-[var(--ts-content-max)]",
        className ?? "",
      ].join(" ")}
    >
      {children}
    </div>
  )
}

