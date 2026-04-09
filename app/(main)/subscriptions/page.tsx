import type { Metadata } from "next"
import StatusBar from "@/components/status/StatusBar"
import SubscriptionsMvp from "@/components/subscriptions/SubscriptionsMvp"
import PageContainer from "@/components/layout/PageContainer"

export const metadata: Metadata = {
  title: "Subscriptions — TalentStar",
  description:
    "Unlock premium content, exclusive access, and advanced earning opportunities. Platform plans and creator subscriptions — coming soon.",
}

export default function SubscriptionsPage() {
  return (
    <PageContainer>
      <StatusBar />
      <SubscriptionsMvp />
    </PageContainer>
  )
}
