"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import TeamFollowToggle from "@/components/team/TeamFollowToggle"
import TeamManagePanel from "@/components/team/TeamManagePanel"
import { formatIsoDateUtc } from "@/lib/formatIsoDateUtc"
import { formatCount } from "@/lib/format"
import { creators } from "@/data/videos"
import type { Team } from "@/lib/teamTypes"
import type { TeamStats } from "@/lib/teamStats"
import type { TeamPerformance } from "@/lib/teamPerformanceStore"

function findLeaderClient(t: Team) {
  return t.members.find((m) => m.role === "leader")
}

export default function TeamProfileClient({ slug }: { slug: string }) {
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [payload, setPayload] = useState<{
    team: Team
    stats: TeamStats
    performance?: TeamPerformance
  } | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    let cancelled = false
    setLoading(true)
    setError(null)
    ;(async () => {
      try {
        const res = await fetch(`/api/teams/${encodeURIComponent(slug)}`, {
          cache: "no-store",
        })
        if (cancelled) return
        if (res.status === 404) {
          setError("not_found")
          setPayload(null)
          return
        }
        if (!res.ok) {
          setError("load_failed")
          setPayload(null)
          return
        }
        const data = (await res.json()) as { team: Team; stats: TeamStats }
        setPayload({ team: data.team, stats: data.stats })
      } catch {
        if (!cancelled) setError("load_failed")
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mounted, slug])

  if (!mounted || loading) {
    return (
      <div className="space-y-8">
        <div className="h-4 w-24 animate-pulse rounded bg-white/10" />
        <div className="flex flex-col gap-6 lg:flex-row">
          <div className="h-28 w-28 shrink-0 animate-pulse rounded-3xl bg-white/10 sm:h-32 sm:w-32" />
          <div className="min-w-0 flex-1 space-y-3">
            <div className="h-4 w-40 animate-pulse rounded bg-white/10" />
            <div className="h-8 w-2/3 max-w-md animate-pulse rounded bg-white/10" />
            <div className="h-20 w-full max-w-xl animate-pulse rounded bg-white/10" />
            <div className="h-10 w-64 animate-pulse rounded-full bg-white/10" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl bg-white/10"
            />
          ))}
        </div>
      </div>
    )
  }

  if (error === "not_found" || !payload) {
    return (
      <div className="space-y-4">
        <p className="text-white/80">This team doesn&apos;t exist or was removed.</p>
        <Link href="/teams" className="text-cyan-400 hover:underline">
          ← Back to teams
        </Link>
      </div>
    )
  }

  if (error === "load_failed") {
    return (
      <div className="space-y-4">
        <p className="text-red-300">Could not load team. Try again.</p>
        <Link href="/teams" className="text-cyan-400 hover:underline">
          ← Back to teams
        </Link>
      </div>
    )
  }

  const { team, stats, performance } = payload
  const leader = findLeaderClient(team)

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <Link href="/teams" className="text-sm text-cyan-400 hover:underline">
          ← Teams
        </Link>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-3xl ring-1 ring-white/10 sm:h-32 sm:w-32">
          <ImageWithFallback
            src={team.avatarUrl}
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <div className="text-sm font-medium text-cyan-200/90">Team profile</div>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">{team.name}</h1>
            <p className="mt-2 max-w-[75ch] whitespace-pre-wrap text-sm text-[var(--ts-text-2)]">
              {team.bio || "No mission statement yet."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-white/50">
            <span>Slug: /team/{team.slug}</span>
            <span>·</span>
            <span>Created {formatIsoDateUtc(team.createdAtISO)} (UTC)</span>
            {leader ? (
              <>
                <span>·</span>
                <span>
                  Leader ID: <code className="text-white/70">{leader.userId}</code>
                </span>
              </>
            ) : null}
          </div>
          <TeamFollowToggle slug={team.slug} initialFollowerCount={stats.followerCount} />
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: "Members", value: formatCount(stats.memberCount) },
          { label: "Team followers", value: formatCount(stats.followerCount) },
          { label: "Linked videos", value: formatCount(stats.videoCount) },
          { label: "Team views (linked)", value: formatCount(stats.totalVideoViews) },
          {
            label: "Engagement index",
            value: formatCount(Math.round(stats.engagementScore)),
          },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-center"
          >
            <div className="text-lg font-bold tabular-nums text-white">{s.value}</div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-white/45">
              {s.label}
            </div>
          </div>
        ))}
      </section>
      <p className="text-xs text-white/45">
        Video stats sum content from creator profiles linked to members. Add members with a linked
        creator to populate team reach.
      </p>

      {performance ? (
        <section className="rounded-[var(--ts-radius)] border border-amber-500/20 bg-amber-950/15 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-white">Competition &amp; support</h2>
            <Link
              href="/teams/competitions"
              className="text-xs font-semibold text-amber-200/90 hover:underline"
            >
              Team tournaments →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-center">
              <div className="text-lg font-bold tabular-nums text-amber-100">
                ⭐{formatCount(performance.totalLiveSupportCoins)}
              </div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-white/45">
                Live match support (coins)
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-center">
              <div className="text-lg font-bold tabular-nums text-emerald-200">
                {formatCount(performance.tournamentWins)}
              </div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-white/45">
                Bracket wins
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-center">
              <div className="text-lg font-bold tabular-nums text-rose-200/90">
                {formatCount(performance.tournamentLosses)}
              </div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-white/45">
                Bracket losses
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">Structure &amp; roles</h2>
        <p className="text-sm text-[var(--ts-text-2)]">
          <span className="font-semibold text-white">Leader</span> controls roster and roles.{" "}
          <span className="font-semibold text-white">Managers</span> can add or remove{" "}
          <span className="font-semibold text-white">Players</span>. Team followers are independent of
          creator follows.
        </p>
        <TeamManagePanel slug={team.slug} team={team} />
      </section>

      <section className="rounded-[var(--ts-radius)] border border-white/10 bg-white/[0.02] p-5">
        <h3 className="text-sm font-bold text-white">Public creator links</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {team.members
            .filter((m) => m.creatorId)
            .map((m) => {
              const c = creators.find((x) => x.id === m.creatorId)
              if (!c) return null
              return (
                <li key={m.userId}>
                  <Link
                    href={`/creator/${c.id}`}
                    className="text-cyan-300 hover:underline ts-focus-ring"
                  >
                    @{c.handle}
                  </Link>{" "}
                  <span className="text-white/45">({m.role})</span>
                </li>
              )
            })}
          {team.members.every((m) => !m.creatorId) ? (
            <li className="text-white/45">No linked creator profiles yet.</li>
          ) : null}
        </ul>
      </section>
    </div>
  )
}
