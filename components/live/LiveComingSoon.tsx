import Link from "next/link"
import { FaBroadcastTower } from "react-icons/fa"
import GoLiveButton from "@/components/live/GoLiveButton"

/**
 * Live hub: real camera streaming via LiveKit (Go Live). No chat, tips, or viewer UI.
 */
export default function LiveComingSoon({ showBackLink = false }: { showBackLink?: boolean }) {
  return (
    <div className="flex w-full max-w-lg flex-col items-center text-center">
      <div className="relative w-full overflow-hidden rounded-3xl border border-white/[0.09] bg-gradient-to-br from-white/[0.07] via-white/[0.02] to-transparent p-1 shadow-[0_32px_80px_-28px_rgba(0,0,0,0.75)] backdrop-blur-xl">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(236,72,153,0.14),transparent)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_100%_100%,rgba(168,85,247,0.1),transparent)]"
          aria-hidden
        />
        <div className="relative rounded-[22px] border border-white/[0.06] bg-[color-mix(in_srgb,var(--ts-bg-card)_75%,transparent)] px-8 py-12 sm:px-10 sm:py-14">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500/35 to-violet-600/25 ring-1 ring-white/10">
            <FaBroadcastTower className="h-7 w-7 text-fuchsia-100/90" aria-hidden />
          </div>
          <h1 className="mt-6 text-balance text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Live Streaming
          </h1>
          <p className="mx-auto mt-4 max-w-[40ch] text-sm leading-relaxed text-[var(--ts-text-2)] sm:text-base">
            Go live with your camera and microphone — powered by LiveKit.
          </p>
          <div className="mt-8 flex w-full justify-center px-1">
            <GoLiveButton />
          </div>
          {showBackLink ? (
            <Link
              href="/live"
              className="mt-6 inline-block text-xs font-semibold text-white/50 transition hover:text-white/80"
            >
              ← Back to Live
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  )
}
