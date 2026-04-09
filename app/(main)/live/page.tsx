import LiveComingSoon from "@/components/live/LiveComingSoon"

export const metadata = {
  title: "Live — TalentStar",
  description: "Go live, connect with your audience, and earn in real-time — coming soon.",
}

export default function LivePage() {
  return (
    <div className="flex min-h-[min(72vh,calc(100svh-var(--ts-header-height)-4rem))] items-center justify-center px-4 py-12 sm:py-16">
      <LiveComingSoon />
    </div>
  )
}
