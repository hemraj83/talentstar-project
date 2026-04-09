import {
  FaBroadcastTower,
  FaCheck,
  FaCrown,
  FaPhotoVideo,
  FaRocket,
  FaStar,
} from "react-icons/fa"

type PlanAccent = "free" | "pro" | "elite"

const platformPlans: {
  id: PlanAccent
  name: string
  badge: string | null
  features: readonly string[]
}[] = [
  {
    id: "free",
    name: "Free Plan",
    badge: null,
    features: ["Basic access to platform"],
  },
  {
    id: "pro",
    name: "Pro Plan",
    badge: "Coming Soon",
    features: ["Advanced growth tools", "Monetization features"],
  },
  {
    id: "elite",
    name: "Elite Plan",
    badge: "Coming Soon",
    features: ["Priority visibility", "Maximum earning potential"],
  },
] as const

const creatorPillars: {
  title: string
  description: string
  icon: typeof FaPhotoVideo
  gradient: string
  iconWrap: string
}[] = [
  {
    title: "Exclusive content access",
    description: "Subscriber-only drops, series, and behind-the-scenes updates from creators you love.",
    icon: FaPhotoVideo,
    gradient: "from-fuchsia-500/25 via-transparent to-violet-600/10",
    iconWrap: "bg-fuchsia-500/15 text-fuchsia-200 ring-fuchsia-400/25",
  },
  {
    title: "Private sessions & live interactions",
    description: "Intimate live rooms, Q&A, and direct moments built for paying supporters.",
    icon: FaBroadcastTower,
    gradient: "from-cyan-500/20 via-transparent to-blue-600/10",
    iconWrap: "bg-cyan-500/12 text-cyan-200 ring-cyan-400/20",
  },
  {
    title: "Premium posts and perks",
    description: "Early access, badges, and member benefits that reward long-term support.",
    icon: FaStar,
    gradient: "from-amber-500/22 via-transparent to-rose-600/10",
    iconWrap: "bg-amber-500/12 text-amber-200 ring-amber-400/22",
  },
]

const planShell: Record<
  PlanAccent,
  { ring: string; glow: string; inner: string }
> = {
  free: {
    ring: "from-white/[0.14] via-white/[0.06] to-white/[0.03]",
    glow: "shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_24px_64px_-12px_rgba(0,0,0,0.55)]",
    inner: "bg-[color-mix(in_srgb,var(--ts-bg-card)_82%,transparent)]",
  },
  pro: {
    ring: "from-fuchsia-500/45 via-violet-500/25 to-indigo-600/20",
    glow: "shadow-[0_0_0_1px_rgba(168,85,247,0.12),0_0_48px_-8px_rgba(168,85,247,0.18),0_28px_72px_-16px_rgba(0,0,0,0.6)]",
    inner: "bg-[color-mix(in_srgb,#0c0a12_88%,transparent)]",
  },
  elite: {
    ring: "from-amber-400/35 via-amber-500/15 to-orange-600/25",
    glow: "shadow-[0_0_0_1px_rgba(245,197,66,0.12),0_0_52px_-6px_rgba(245,197,66,0.14),0_28px_72px_-16px_rgba(0,0,0,0.6)]",
    inner: "bg-[color-mix(in_srgb,#120e08_90%,transparent)]",
  },
}

export default function SubscriptionsMvp() {
  return (
    <div className="relative w-full pb-12 pt-1 sm:pb-16">
      <div
        className="pointer-events-none absolute -left-[min(20%,120px)] top-0 h-[420px] w-[420px] rounded-full bg-fuchsia-600/[0.07] blur-[100px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-[min(15%,100px)] top-48 h-[360px] w-[360px] rounded-full bg-violet-600/[0.08] blur-[90px]"
        aria-hidden
      />

      <div className="relative space-y-14 sm:space-y-20">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-white/[0.06] via-white/[0.02] to-transparent p-1 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.65)] backdrop-blur-xl">
          <div
            className="absolute inset-0 bg-[radial-gradient(ellipse_90%_60%_at_50%_-20%,rgba(236,72,153,0.12),transparent)]"
            aria-hidden
          />
          <div
            className="absolute inset-0 bg-[radial-gradient(ellipse_70%_50%_at_100%_0%,rgba(168,85,247,0.1),transparent)]"
            aria-hidden
          />
          <div className="relative rounded-[22px] border border-white/[0.06] bg-[color-mix(in_srgb,var(--ts-bg)_78%,transparent)] px-6 py-10 sm:px-10 sm:py-14">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
              <div className="max-w-2xl space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">
                    Coming Soon
                  </span>
                  <span className="hidden h-px w-8 bg-gradient-to-r from-white/25 to-transparent sm:block" aria-hidden />
                </div>
                <h1 className="text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]">
                  Subscriptions
                </h1>
                <p className="max-w-[52ch] text-base leading-relaxed text-[var(--ts-text-2)] sm:text-lg">
                  Unlock premium content, exclusive access, and advanced earning opportunities.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3 lg:justify-end">
                <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 shadow-inner shadow-white/[0.03]">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-500/30 to-violet-600/20 ring-1 ring-white/10">
                    <FaCrown className="h-4 w-4 text-fuchsia-100/90" aria-hidden />
                  </span>
                  <div className="text-left">
                    <p className="text-xs font-semibold text-white/90">Creator-ready</p>
                    <p className="text-[11px] text-white/45">Built for scale</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 shadow-inner shadow-white/[0.03]">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/25 to-blue-600/15 ring-1 ring-white/10">
                    <FaRocket className="h-4 w-4 text-cyan-100/90" aria-hidden />
                  </span>
                  <div className="text-left">
                    <p className="text-xs font-semibold text-white/90">Unified billing</p>
                    <p className="text-[11px] text-white/45">One place to grow</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform plans */}
        <section aria-labelledby="subscriptions-plans-heading" className="space-y-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">Platform</p>
              <h2
                id="subscriptions-plans-heading"
                className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                Plans that scale with you
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[var(--ts-text-2)]">
                Start free, then unlock pro tools and elite reach when you&apos;re ready — no pricing shown yet.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:gap-6">
            {platformPlans.map((plan) => {
              const shell = planShell[plan.id]
              return (
                <div
                  key={plan.id}
                  className={`group relative rounded-2xl bg-gradient-to-b p-[1px] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 motion-reduce:transform-none ${shell.ring} ${shell.glow}`}
                >
                  <div
                    className={`flex h-full flex-col rounded-[15px] border border-white/[0.05] ${shell.inner} backdrop-blur-md px-6 pb-7 pt-6 sm:px-7 sm:pb-8 sm:pt-7`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-semibold tracking-tight text-white sm:text-xl">{plan.name}</h3>
                      {plan.badge ? (
                        <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">
                          {plan.badge}
                        </span>
                      ) : null}
                    </div>
                    <ul className="mt-6 space-y-3">
                      {plan.features.map((f) => (
                        <li key={f} className="flex gap-3 text-sm leading-snug text-white/75">
                          <span
                            className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/[0.06] ring-1 ring-white/[0.08]"
                            aria-hidden
                          >
                            <FaCheck className="h-2.5 w-2.5 text-emerald-400/90" />
                          </span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-8 h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    <p className="mt-4 text-xs text-white/40">Pricing announced at launch.</p>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {/* Creator subscriptions */}
        <section
          aria-labelledby="subscriptions-creators-heading"
          className="relative overflow-hidden rounded-3xl border border-white/[0.08] p-1 shadow-[0_28px_90px_-28px_rgba(0,0,0,0.7)]"
        >
          <div
            className="absolute inset-0 bg-gradient-to-br from-violet-950/40 via-transparent to-fuchsia-950/25"
            aria-hidden
          />
          <div className="relative rounded-[22px] border border-white/[0.06] bg-[color-mix(in_srgb,var(--ts-bg-card)_70%,transparent)] px-6 py-10 backdrop-blur-xl sm:px-10 sm:py-12">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fuchsia-300/55">For fans &amp; supporters</p>
              <h2
                id="subscriptions-creators-heading"
                className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                Support &amp; Subscribe to Creators
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--ts-text-2)] sm:text-base">
                A subscription layer designed for real relationships — not noisy feeds or inflated metrics.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-4">
              {creatorPillars.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.title}
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.03] p-5 shadow-[0_16px_48px_-20px_rgba(0,0,0,0.5)] transition-[transform,box-shadow,border-color] duration-300 hover:border-white/[0.11] hover:shadow-[0_24px_56px_-18px_rgba(0,0,0,0.55)] motion-reduce:transition-none sm:p-6"
                  >
                    <div
                      className={`pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gradient-to-br opacity-60 blur-2xl ${item.gradient}`}
                      aria-hidden
                    />
                    <div
                      className={`relative flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${item.iconWrap}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                    </div>
                    <h3 className="relative mt-4 text-base font-semibold text-white">{item.title}</h3>
                    <p className="relative mt-2 text-sm leading-relaxed text-[var(--ts-text-2)]">
                      {item.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        <p className="text-center text-xs leading-relaxed text-white/38 sm:text-sm">
          We&apos;re building a powerful monetization stack for creators — transparent, fair, and built to last.
        </p>
      </div>
    </div>
  )
}
