import { Suspense } from "react"
import StatusBar from "@/components/status/StatusBar"
import CategoryBar from "@/components/home/CategoryBar"
import HomeFeed from "@/components/home/HomeFeed"
import { loadHomePageData } from "@/modules/feed/loadHomeData"
import PageContainer from "@/components/layout/PageContainer"

/**
 * Homepage `/` — MUST stay at `app/(main)/page.tsx` (not `app/page.tsx`) so this route is
 * wrapped by `app/(main)/layout.tsx` (AppShell). A root `app/page.tsx` would resolve `/`
 * without the `(main)` segment and skip Header/Sidebar/chrome.
 */
export default async function HomePage() {
  const data = await loadHomePageData()

  return (
    <PageContainer className="w-full">
      <StatusBar />
      <Suspense fallback={null}>
        <CategoryBar />
      </Suspense>
      <Suspense fallback={<div className="h-[60vh] w-full rounded-3xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />}>
        <HomeFeed key="home-feed" initialData={data} />
      </Suspense>
    </PageContainer>
  )
}