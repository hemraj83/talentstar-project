import Link from "next/link"
import { FaArrowLeft } from "react-icons/fa"
import WalletSubnav from "@/components/wallet/WalletSubnav"

export const metadata = {
  title: "Wallet — TalentStar",
  description: "Balance, transactions, deposits, and withdrawals.",
}

export default function WalletLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/70 transition hover:bg-white/5 hover:text-white"
        >
          <FaArrowLeft />
          Back
        </Link>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">Wallet</h1>
      </div>
      <WalletSubnav />
      {children}
    </div>
  )
}
