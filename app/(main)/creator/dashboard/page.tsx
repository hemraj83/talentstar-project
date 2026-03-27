import Link from "next/link"
import { creators } from "@/data/videos"
import CreatorDashboardClient from "@/components/creator/CreatorDashboardClient"
import { FaArrowLeft } from "react-icons/fa"

export const metadata = {
  title: "Creator Dashboard — TalentStar",
  description: "Control your monetization settings and track earnings.",
}

export default function CreatorDashboardPage() {
  const creatorOptions = creators.filter((c) => c.id !== "upload")

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-8">
      <div className="flex items-center gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-white/5 hover:text-[var(--ts-text)]"
        >
          <FaArrowLeft />
          Back
        </Link>
        <h1 className="text-2xl font-bold text-white">Creator Dashboard</h1>
      </div>

      <p className="text-sm text-white/70">
        Select your creator profile to manage settings and view earnings.
      </p>

      <div className="flex gap-2">
        <Link
          href="/creator/campaigns"
          className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10"
        >
          Brand Campaigns
        </Link>
      </div>

      <CreatorDashboardClient creators={creatorOptions} />
    </div>
  )
}
