import Link from "next/link"
import { notFound } from "next/navigation"
import { getCampaign } from "@/lib/campaignStore"
import CampaignDetailClient from "@/components/campaign/CampaignDetailClient"
import { FaArrowLeft } from "react-icons/fa"

export const metadata = {
  title: "Campaign — TalentStar",
  description: "Brand campaign details and application.",
}

export default async function CampaignPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const campaign = await getCampaign(id)
  if (!campaign) notFound()

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center gap-4">
        <Link
          href="/creator/campaigns"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-white/5 hover:text-[var(--ts-text)]"
        >
          <FaArrowLeft />
          Back
        </Link>
        <h1 className="text-2xl font-bold text-white">Campaign</h1>
      </div>

      <CampaignDetailClient campaign={campaign} />
    </div>
  )
}
