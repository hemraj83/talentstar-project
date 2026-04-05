"use client"

import Link from "next/link"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { useWalletSimOptional } from "@/components/wallet/WalletSimProvider"
import useAnonUserId from "@/lib/useAnonUserId"
import { FaCoins, FaLock, FaChartPie, FaHistory, FaPlusCircle } from "react-icons/fa"

export default function WalletOverviewPage() {
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const walletSim = useWalletSimOptional()
  const spendableCoins =
    userId && walletSim ? walletSim.getCoins(userId) : typeof wallet?.balance === "number" ? wallet.balance : 0

  return (
    <div className="space-y-6">
      <div className="ts-card rounded-2xl border border-white/10 bg-gradient-to-br from-[var(--ts-accent)]/10 to-transparent p-6">
        <div className="text-sm font-medium text-white/60">Spendable balance</div>
        <div className="mt-2 flex items-baseline gap-2">
          <FaCoins className="text-[var(--ts-accent)]" />
          <span className="text-4xl font-extrabold tabular-nums text-white">
            {spendableCoins.toLocaleString()}
          </span>
          <span className="text-sm text-white/50">⭐ coins</span>
        </div>
        {wallet?.balances ? (
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-white/55 sm:grid-cols-4">
            {Object.entries(wallet.balances).map(([k, v]) => (
              <div key={k} className="rounded-lg bg-white/5 px-2 py-1.5">
                <span className="uppercase tracking-wide text-white/40">{k}</span>
                <div className="font-semibold text-white/90">{Number(v).toLocaleString()}</div>
              </div>
            ))}
          </div>
        ) : null}
        {!userId ? (
          <p className="mt-4 text-sm text-amber-200/90">Sign in to load your wallet.</p>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/wallet/deposit"
          className="ts-card flex items-center gap-3 rounded-2xl border border-white/10 p-4 transition hover:border-[var(--ts-accent)]/30 hover:bg-white/[0.04]"
        >
          <FaPlusCircle className="h-8 w-8 text-emerald-400" />
          <div>
            <div className="font-semibold text-white">Add coins</div>
            <div className="text-xs text-white/55">Razorpay (INR) or instant package</div>
          </div>
        </Link>
        <Link
          href="/wallet/transactions"
          className="ts-card flex items-center gap-3 rounded-2xl border border-white/10 p-4 transition hover:border-white/20 hover:bg-white/[0.04]"
        >
          <FaHistory className="h-8 w-8 text-cyan-300/90" />
          <div>
            <div className="font-semibold text-white">Transaction history</div>
            <div className="text-xs text-white/55">Tips, purchases, payouts</div>
          </div>
        </Link>
        <Link
          href="/wallet/withdraw"
          className="ts-card flex items-center gap-3 rounded-2xl border border-white/10 p-4 transition hover:border-white/20 hover:bg-white/[0.04]"
        >
          <FaCoins className="h-8 w-8 text-amber-300/90" />
          <div>
            <div className="font-semibold text-white">Withdraw</div>
            <div className="text-xs text-white/55">Request payout from earnings</div>
          </div>
        </Link>
        <Link
          href="/wallet/security"
          className="ts-card flex items-center gap-3 rounded-2xl border border-white/10 p-4 transition hover:border-white/20 hover:bg-white/[0.04]"
        >
          <FaLock className="h-8 w-8 text-violet-300/90" />
          <div>
            <div className="font-semibold text-white">Security (OTP)</div>
            <div className="text-xs text-white/55">Required for withdrawals</div>
          </div>
        </Link>
        <Link
          href="/wallet/earnings"
          className="ts-card flex items-center gap-3 rounded-2xl border border-white/10 p-4 transition hover:border-white/20 hover:bg-white/[0.04] sm:col-span-2"
        >
          <FaChartPie className="h-8 w-8 text-rose-300/90" />
          <div>
            <div className="font-semibold text-white">Earnings analytics</div>
            <div className="text-xs text-white/55">Last 30 days breakdown</div>
          </div>
        </Link>
      </div>
    </div>
  )
}
