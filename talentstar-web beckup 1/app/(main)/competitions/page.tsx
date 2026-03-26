import Link from "next/link"

const comps = [
  {
    id: "comp1",
    title: "Global Vocal Showcase",
    description: "Weekly spotlight. Top 10 win featured placement + rewards.",
    status: "Open",
  },
  {
    id: "comp2",
    title: "Neon Choreo Challenge",
    description: "Create a 30–60s routine. Best transitions + creativity.",
    status: "Open",
  },
  {
    id: "comp3",
    title: "Comedy Sprint",
    description: "60 seconds. Setup + punchline. Audience votes decide.",
    status: "Soon",
  },
]

export default function CompetitionsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-[var(--ts-text-2)]">Ranked showcases</div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Competitions
          </h1>
          <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
            Curated challenges that drive discovery—built like a Netflix season,
            powered by TikTok energy.
          </p>
        </div>
        <Link
          href="/upload"
          className="rounded-xl bg-[var(--ts-accent-2)] px-4 py-2 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(255,59,92,0.22)] transition hover:translate-y-[-1px] ts-focus-ring"
        >
          Submit entry
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {comps.map((c) => (
          <div key={c.id} className="ts-card rounded-3xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-lg font-semibold text-white">{c.title}</div>
                <div className="mt-2 text-sm text-[var(--ts-text-2)]">
                  {c.description}
                </div>
              </div>
              <div
                className={[
                  "rounded-xl px-3 py-2 text-xs font-semibold ring-1",
                  c.status === "Open"
                    ? "bg-[var(--ts-accent)]/15 text-white ring-[var(--ts-accent)]/25"
                    : "bg-white/5 text-white/70 ring-white/10",
                ].join(" ")}
              >
                {c.status}
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <div className="text-xs text-white/55">Prize pool: Coming soon</div>
              <Link
                href="/upload"
                className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring"
              >
                Upload entry
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

