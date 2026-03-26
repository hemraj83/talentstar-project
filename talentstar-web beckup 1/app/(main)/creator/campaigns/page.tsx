import Link from "next/link"
import CreatorCampaignsClient from "@/components/campaign/CreatorCampaignsClient"
import { FaArrowLeft } from "react-icons/fa"

export const metadata = {
  title: "Campaigns — TalentStar",
  description: "Browse and apply to brand campaigns.",
}

export default function CreatorCampaignsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex items-center gap-4">
        <Link
          href="/creator/dashboard"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-white/5 hover:text-[var(--ts-text)]"
        >
          <FaArrowLeft />
          Back
        </Link>
        <h1 className="text-2xl font-bold text-white">Brand Campaigns</h1>
      </div>

      <CreatorCampaignsClient />
    </div>
  )
}
