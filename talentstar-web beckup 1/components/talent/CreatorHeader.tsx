import Link from "next/link"
import type { Creator } from "@/lib/types"
import { categoryDisplayLabel } from "@/lib/categoryLabels"
import FollowToggle from "@/components/talent/FollowToggle"

export default function CreatorHeader({ creator }: { creator: Creator }) {
  return (
    <div className="ts-card overflow-hidden rounded-3xl">
      <div className="relative h-36 border-b border-white/5 ts-creator-header-bg sm:h-44">
        <div className="absolute inset-0 opacity-80 ts-creator-header-radial" />
      </div>
      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="-mt-14 grid h-20 w-20 place-items-center overflow-hidden rounded-3xl bg-white/5 ring-1 ring-white/10 sm:h-24 sm:w-24">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={creator.avatarUrl}
                alt={`${creator.displayName} avatar`}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/creator/${creator.id}`}>
                  <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl hover:underline">
                    {creator.displayName}
                  </h1>
                </Link>
                <span className="text-sm text-[var(--ts-text-2)]">
                  @{creator.handle}
                </span>
              </div>
              <p className="mt-2 max-w-[70ch] text-sm text-[var(--ts-text-2)]">
                {creator.bio}
              </p>
              {creator.isInspiring && creator.story && (
                <div className="mt-3 max-w-[70ch] rounded-2xl border border-rose-400/20 bg-rose-500/[0.08] px-4 py-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-rose-200/90">
                    Inspiring story
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/90">{creator.story}</p>
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <FollowToggle
                  creatorId={creator.id}
                  baseFollowers={creator.followers}
                  showButton={creator.id !== "upload"}
                />
                {creator.isLimitlessTalent && (
                  <span className="rounded-full bg-orange-500/15 px-3 py-2 font-semibold text-orange-100 ring-1 ring-orange-400/30">
                    Limitless Creator 🔥
                  </span>
                )}
                {creator.talentType && (
                  <span className="rounded-full bg-white/[0.08] px-3 py-2 font-semibold text-white ring-1 ring-white/10">
                    {creator.talentType}
                  </span>
                )}
                {creator.categories.slice(0, 4).map((c) => (
                  <span
                    key={c}
                    className="rounded-full bg-[var(--ts-accent)]/12 px-3 py-2 font-semibold text-white ring-1 ring-[var(--ts-accent)]/20"
                  >
                    {categoryDisplayLabel(c)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {creator.id !== "upload" && (
              <Link
                href="/creator/dashboard"
                className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring"
              >
                Dashboard
              </Link>
            )}
            {creator.id === "upload" && (
              <Link
                href="/upload"
                className="rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/7 ts-focus-ring"
              >
                Upload
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

