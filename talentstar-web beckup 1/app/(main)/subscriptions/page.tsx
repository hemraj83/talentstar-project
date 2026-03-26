import type { Metadata } from "next"
import StatusBar from "@/components/status/StatusBar"
import SubscriptionsFeed from "@/components/home/SubscriptionsFeed"

export const metadata: Metadata = {
  title: "Subscriptions — TalentStar",
}

export default function SubscriptionsPage() {
  return (
    <div>
      <StatusBar />
      <SubscriptionsFeed />
    </div>
  )
}
