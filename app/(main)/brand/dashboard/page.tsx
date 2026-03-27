import Link from "next/link"
import BrandDashboardClient from "@/components/campaign/BrandDashboardClient"
import { FaArrowLeft } from "react-icons/fa"

export const metadata = {
  title: "Brand Dashboard — TalentStar",
  description: "Create and manage brand campaigns.",
}

export default function BrandDashboardPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex items-center gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[var(--ts-text-2)] transition hover:bg-white/5 hover:text-[var(--ts-text)]"
        >
          <FaArrowLeft />
          Back
        </Link>
        <h1 className="text-2xl font-bold text-white">Brand Dashboard</h1>
      </div>

      <BrandDashboardClient />
    </div>
  )
}
