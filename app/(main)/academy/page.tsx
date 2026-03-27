import Link from "next/link"

const stats = [
  { label: "Total students", value: "500K+" },
  { label: "Expert instructors", value: "1,200+" },
  { label: "Courses available", value: "5,000+" },
  { label: "Average rating", value: "4.8" },
]

export default function AcademyPage() {
  return (
    <div className="space-y-6">
      <section className="ts-card relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div className="absolute inset-0 opacity-80 ts-academy-hero-radial" />
        <div className="relative">
          <div className="inline-flex items-center rounded-full bg-white/5 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/10">
            Talent Academy
          </div>
          <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
            Learn from the{" "}
            <span className="text-[var(--ts-accent)] drop-shadow-[0_0_18px_rgba(245,197,66,0.22)]">
              World’s Best
            </span>{" "}
            Talent
          </h1>
          <p className="mt-3 max-w-[80ch] text-sm text-[var(--ts-text-2)] sm:text-base">
            Master any skill with courses taught by top creators. From singing to
            magic, dance to comedy—learn directly from the pros.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link
              href="/categories"
              className="rounded-xl bg-[var(--ts-accent-2)] px-4 py-2 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(255,59,92,0.18)] transition hover:translate-y-[-1px] ts-focus-ring"
            >
              Browse courses
            </Link>
            <Link
              href="/studio"
              className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring"
            >
              Become an instructor
            </Link>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="ts-card rounded-3xl p-5">
            <div className="text-xs font-semibold text-white/65">{s.label}</div>
            <div className="mt-2 text-2xl font-extrabold tracking-tight text-white">
              {s.value}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

