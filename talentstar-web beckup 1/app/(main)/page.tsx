import { Suspense } from "react"
import StatusBar from "@/components/status/StatusBar"
import CategoryBar from "@/components/home/CategoryBar"
import HomeFeed from "@/components/home/HomeFeed"
import { loadHomePageData } from "@/modules/feed/loadHomeData"

/**
 * Homepage `/` — lives in the `(main)` segment so it uses the same AppShell layout
 * as the rest of the app (Header + Sidebar + Main + MobileNav).
 */
export default async function HomePage() {
  const data = await loadHomePageData()

  return (
    <div className="w-full">
      <StatusBar />
      <Suspense fallback={null}>
        <CategoryBar />
      </Suspense>
      <Suspense fallback={<div className="h-[60vh] w-full rounded-3xl ts-skeleton-shimmer" />}>
        <HomeFeed key="home-feed" initialData={data} />
      </Suspense>
    </div>
  )
}
