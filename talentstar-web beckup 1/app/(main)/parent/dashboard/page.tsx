import { getParentGuardianDashboard } from "@/lib/guardianControlStore"

type Props = {
  searchParams?: Promise<{ parentId?: string }>
}

export default async function ParentDashboardPage({ searchParams }: Props) {
  const q = searchParams ? await searchParams : {}
  const parentId = (q.parentId ?? "p1").trim() || "p1"
  const data = await getParentGuardianDashboard(parentId)

  return (
    <div className="space-y-6">
      <div>
        <div className="text-sm text-[var(--ts-text-2)]">Guardian AI Control</div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Parent Dashboard</h1>
        <p className="mt-2 text-sm text-[var(--ts-text-2)]">
          Activity tracking, chat safety, earnings lock, and real-time alerts for minor safety.
        </p>
      </div>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-sm font-semibold text-white">Children & policies</h2>
        <div className="mt-3 space-y-2 text-sm text-white/80">
          {data.children.length === 0 ? (
            <div className="text-white/55">No linked children yet.</div>
          ) : (
            data.children.map((c) => (
              <div key={c.childId} className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                <div className="font-semibold text-white">{c.childId}</div>
                <div className="text-xs text-white/60">
                  Chat safety: {c.policy.chatSafetyMode} · Earnings lock:{" "}
                  {c.policy.earningsLocked ? "On" : "Off"}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-sm font-semibold text-white">Safety alerts</h2>
        <div className="mt-3 space-y-2 text-sm">
          {data.alerts.length === 0 ? (
            <div className="text-white/55">No alerts yet.</div>
          ) : (
            data.alerts.slice(0, 20).map((a) => (
              <div key={a.id} className="rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-red-100">
                <div className="font-semibold">
                  [{a.type}] {a.message}
                </div>
                <div className="text-xs text-red-200/75">
                  Child: {a.childId} · Severity: {a.severity} · {new Date(a.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-sm font-semibold text-white">Recent activity</h2>
        <div className="mt-3 space-y-2 text-sm text-white/80">
          {data.activity.length === 0 ? (
            <div className="text-white/55">No activity yet.</div>
          ) : (
            data.activity.slice(0, 24).map((a) => (
              <div key={a.id} className="rounded-xl border border-white/10 bg-black/20 px-3 py-2">
                <div className="font-medium text-white">
                  {a.type} · {a.userId}
                </div>
                <div className="text-xs text-white/60">
                  {a.detail ? `${a.detail} · ` : ""}Severity: {a.severity} ·{" "}
                  {new Date(a.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}
