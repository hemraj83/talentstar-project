"use client"

import { usePathname } from "next/navigation"
import Sidebar from "@/components/layout/Sidebar"
import MainContent from "@/components/layout/MainContent"
import MobileNav from "@/components/app-shell/MobileNav"

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isShortsPage = pathname?.startsWith("/shorts")

  return (
    <div className="min-h-[calc(100svh-var(--ts-header-height))]">
      <div className="mx-auto grid w-full max-w-[var(--ts-layout-max)] grid-cols-1 gap-4 px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] pt-4 sm:gap-5 sm:px-4 sm:pt-5 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-5 lg:pt-5 xl:gap-8 xl:px-6">
        <Sidebar />
        <MainContent>
          <div className={isShortsPage ? "flex justify-center" : undefined}>{children}</div>
        </MainContent>
      </div>
      <MobileNav />
    </div>
  )
}
