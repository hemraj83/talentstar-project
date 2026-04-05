import type { Metadata } from "next"
import StatusBar from "@/components/status/StatusBar"
import SubscriptionsFeed from "@/components/home/SubscriptionsFeed"
import PageContainer from "@/components/layout/PageContainer"

export const metadata: Metadata = {
  title: "Subscriptions — TalentStar",
}

export default function SubscriptionsPage() {
  return (
    <PageContainer>
      <StatusBar />
      <SubscriptionsFeed />
    </PageContainer>
  )
}
