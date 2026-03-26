"use client"

import { useCallback, useEffect, useState } from "react"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts"
import { CREDENTIALS_INCLUDE, refreshAuthSession } from "@/lib/sessionClient"

type EarningsPayload = {
  success?: boolean
  totalAllTime?: number
  totalLast30?: number
  byType?: Record<string, number>
  last30Days?: { date: string; coins: number }[]
  balances?: { main: number; earning: number; referral: number; locked: number }
}

function formatDay(d: string) {
  const dt = new Date(`${d}T12:00:00Z`)
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

export default function WalletEarningsPage() {
  const [data, setData] = useState<EarningsPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setErr(null)
    try {
      let res = await fetch("/api/wallet/earnings", { credentials: CREDENTIALS_INCLUDE })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/wallet/earnings", { credentials: CREDENTIALS_INCLUDE })
      }
      if (!res.ok) {
        setErr(res.status === 401 ? "Sign in to view earnings." : "Could not load analytics.")
        setData(null)
        return
      }
      setData((await res.json()) as EarningsPayload)
    } catch {
      setErr("Network error")
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (loading && !data) {
    return <div className="py-12 text-center text-white/50">Loading analytics…</div>
  }

  const chartData = (data?.last30Days ?? []).map((d) => ({
    ...d,
    label: formatDay(d.date),
  }))

  return (
    <div className="space-y-6">
      {err ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          {err}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ts-card rounded-2xl border border-white/10 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-white/45">All-time (incoming)</div>
          <div className="mt-2 text-2xl font-extrabold text-[var(--ts-accent)]">
            {(data?.totalAllTime ?? 0).toLocaleString()} ⭐
          </div>
        </div>
        <div className="ts-card rounded-2xl border border-white/10 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-white/45">Last 30 days</div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-300">
            {(data?.totalLast30 ?? 0).toLocaleString()} ⭐
          </div>
        </div>
        <div className="ts-card rounded-2xl border border-white/10 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-white/45">Earning pool</div>
          <div className="mt-2 text-2xl font-extrabold text-white">
            {(data?.balances?.earning ?? 0).toLocaleString()} ⭐
          </div>
        </div>
      </div>

      <div className="ts-card rounded-2xl border border-white/10 p-6">
        <h2 className="text-lg font-bold text-white">Daily earnings (30d)</h2>
        <div className="mt-4 h-64">
          {chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-white/40">No earning events in this window.</div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="label" stroke="rgba(255,255,255,0.4)" tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 11 }} />
                <YAxis stroke="rgba(255,255,255,0.4)" tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: "#18181b",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "12px",
                  }}
                  formatter={(v) => {
                    const n = typeof v === "number" ? v : Number(v)
                    return [`${Number.isFinite(n) ? n.toLocaleString() : "0"} ⭐`, "Earnings"]
                  }}
                />
                <Bar dataKey="coins" fill="var(--ts-accent)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="ts-card rounded-2xl border border-white/10 p-6">
        <h2 className="text-lg font-bold text-white">By type (last 30 days)</h2>
        <ul className="mt-4 space-y-2">
          {data?.byType && Object.keys(data.byType).length > 0 ? (
            Object.entries(data.byType).map(([k, v]) => (
              <li key={k} className="flex justify-between rounded-xl bg-white/5 px-4 py-2 text-sm">
                <span className="text-white/75">{k}</span>
                <span className="font-semibold text-[var(--ts-accent)]">{v.toLocaleString()} ⭐</span>
              </li>
            ))
          ) : (
            <li className="text-sm text-white/45">No breakdown yet.</li>
          )}
        </ul>
      </div>
    </div>
  )
}
