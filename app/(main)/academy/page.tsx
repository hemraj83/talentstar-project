import type { Metadata } from "next"
import Link from "next/link"
import { FaChalkboardTeacher, FaRocket, FaVideo } from "react-icons/fa"

export const metadata: Metadata = {
  title: "Talent Master Academy (Coming Soon) — TalentStar",
  description:
    "Learn, grow, and monetize your talent. Premium creator education — launching soon.",
}

const launchHighlights = [
  { icon: "🚀", text: "Launching Soon" },
  { icon: "🎯", text: "Early Access for Creators" },
  { icon: "💡", text: "Build Before Everyone Else" },
] as const

const featureCards = [
  {
    title: "Learn from Top Creators",
    body: "Master real-world skills directly from experienced creators.",
    icon: FaChalkboardTeacher,
    accent: "from-violet-500/20 to-fuchsia-500/10 ring-violet-400/20",
  },
  {
    title: "Build Your Personal Brand",
    body: "Grow your audience and turn your talent into influence.",
    icon: FaRocket,
    accent: "from-amber-500/15 to-rose-500/10 ring-amber-400/20",
  },
  {
    title: "Earn by Teaching Skills",
    body: "Create courses, host live sessions, and monetize your expertise.",
    icon: FaVideo,
    accent: "from-cyan-500/15 to-emerald-500/10 ring-cyan-400/20",
  },
] as const

const howItWorks = [
  "Upload recorded courses",
  "Host live training sessions (Zoom / Live)",
  "Earn from your skills",
] as const

export default function AcademyPage() {
  return (
    <div className="space-y-10 pb-8 sm:space-y-14 sm:pb-12">
      <section className="ts-card relative overflow-hidden rounded-3xl p-6 sm:p-10">
        <div className="absolute inset-0 opacity-80 ts-academy-hero-radial" aria-hidden />
        <div className="relative">
          <div className="inline-flex items-center rounded-full bg-white/5 px-3 py-2 text-xs font-semibold text-amber-100/90 ring-1 ring-amber-400/25">
            In development
          </div>
          <h1 className="mt-4 text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.5rem]">
            Talent Master Academy (Coming Soon)
          </h1>
          <p className="mt-4 max-w-[70ch] text-sm leading-relaxed text-[var(--ts-text-2)] sm:text-base">
            Learn, grow, and monetize your talent with real-world skills and expert guidance.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href="/categories"
              className="inline-flex justify-center rounded-xl bg-[var(--ts-accent-2)] px-5 py-2.5 text-center text-sm font-semibold text-white shadow-[0_14px_34px_rgba(255,59,92,0.18)] transition hover:translate-y-[-1px] ts-focus-ring"
            >
              Explore Categories (Coming Soon)
            </Link>
            <Link
              href="/upload"
              className="inline-flex justify-center rounded-xl bg-white/5 px-5 py-2.5 text-center text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/[0.07] ts-focus-ring"
            >
              Start Teaching (Live / Upload)
            </Link>
          </div>
          <p className="mt-3 max-w-[65ch] text-xs text-[var(--ts-text-2)]">
            Publish from{" "}
            <Link href="/upload" className="text-white/80 underline-offset-2 hover:underline">
              Upload
            </Link>{" "}
            or go{" "}
            <Link href="/live" className="text-white/80 underline-offset-2 hover:underline">
              Live
            </Link>{" "}
            today — Master Academy course tools arrive later.
          </p>
        </div>
      </section>

      <section aria-label="Launch status">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {launchHighlights.map((item) => (
            <div
              key={item.text}
              className="ts-card flex items-center gap-3 rounded-2xl border border-white/[0.06] px-4 py-4 sm:px-5"
            >
              <span className="text-2xl" aria-hidden>
                {item.icon}
              </span>
              <p className="text-sm font-semibold text-white/90">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="master-academy-features">
        <h2
          id="master-academy-features"
          className="text-lg font-bold tracking-tight text-white sm:text-xl"
        >
          What you&apos;ll get
        </h2>
        <p className="mt-1 max-w-[60ch] text-sm text-[var(--ts-text-2)]">
          A premium learning and earning ecosystem — built for the next wave of creators.
        </p>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {featureCards.map((card) => {
            const Icon = card.icon
            return (
              <article
                key={card.title}
                className={`ts-card rounded-2xl border border-white/[0.06] bg-gradient-to-br p-5 ${card.accent}`}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
                  <Icon className="h-5 w-5 text-white/90" aria-hidden />
                </div>
                <h3 className="mt-4 text-base font-bold text-white">{card.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ts-text-2)]">{card.body}</p>
              </article>
            )
          })}
        </div>
      </section>

      <section
        className="ts-card rounded-3xl border border-white/[0.06] p-6 sm:p-8"
        aria-labelledby="how-it-works"
      >
        <h2 id="how-it-works" className="text-lg font-bold tracking-tight text-white sm:text-xl">
          How it works
        </h2>
        <ol className="mt-5 space-y-4">
          {howItWorks.map((step, i) => (
            <li key={step} className="flex gap-4">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white ring-1 ring-white/15"
                aria-hidden
              >
                {i + 1}
              </span>
              <span className="pt-1 text-sm leading-relaxed text-white/85">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <footer className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-5 py-4 text-center sm:px-6">
        <p className="text-sm leading-relaxed text-[var(--ts-text-2)]">
          We are building this for the next generation of creators. Stay tuned.
        </p>
      </footer>
    </div>
  )
}
