"use client"

import { usePathname } from "next/navigation"
import Sidebar from "@/components/layout/Sidebar"
import MainContent from "@/components/layout/MainContent"
import MobileNav from "@/components/app-shell/MobileNav"

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isShortsPage = pathname?.startsWith("/shorts")

  return (
    <div className="min-h-[calc(100vh-64px)]">
      <div className="mx-auto grid w-full max-w-[1920px] grid-cols-1 gap-0 px-2 pb-24 pt-3 md:px-3 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start lg:gap-3 lg:px-3 xl:gap-4 xl:px-4 2xl:px-5">
        <Sidebar />
        <MainContent>
          <div className={isShortsPage ? "flex justify-center" : undefined}>{children}</div>
        </MainContent>
      </div>
      <MobileNav />
    </div>
  )
}
