import LiveComingSoon from "@/components/live/LiveComingSoon"

export const metadata = {
  title: "Live — TalentStar",
  description: "Live streaming — coming soon.",
}

/** Legacy stream URLs show the same placeholder; APIs remain for future use. */
export default function LiveStreamPlaceholderPage() {
  return (
    <div className="flex min-h-[min(72vh,calc(100svh-var(--ts-header-height)-4rem))] flex-col items-center justify-center px-4 py-12 sm:py-16">
      <LiveComingSoon showBackLink />
    </div>
  )
}
