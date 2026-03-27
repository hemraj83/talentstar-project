"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import ImageWithFallback from "@/components/ui/ImageWithFallback"
import { formatCount } from "@/lib/format"
import type { Team } from "@/lib/teamTypes"

function findLeaderClient(t: Team) {
  return t.members.find((m) => m.role === "leader")
}

export default function TeamsDirectoryClient() {
  const [mounted, setMounted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<{ team: Team; followers: number }[]>([])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!mounted) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/teams", { cache: "no-store" })
        if (!res.ok) return
        const data = (await res.json()) as {
          rows?: { team: Team; followers: number }[]
        }
        if (cancelled) return
        setRows(Array.isArray(data.rows) ? data.rows : [])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [mounted])

  if (!mounted || loading) {
    return (
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <li
            key={i}
            className="h-36 animate-pulse rounded-[var(--ts-radius)] bg-white/10"
          />
        ))}
      </ul>
    )
  }

  if (rows.length === 0) {
    return (
      <p className="text-sm text-white/55">
        No teams yet.{" "}
        <Link href="/teams/new" className="text-cyan-300 hover:underline">
          Create the first one
        </Link>
        .
      </p>
    )
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map(({ team, followers }) => {
        const leader = findLeaderClient(team)
        return (
          <li key={team.id}>
            <Link
              href={`/team/${encodeURIComponent(team.slug)}`}
              className="group block rounded-[var(--ts-radius)] border border-white/10 bg-white/[0.03] p-5 transition hover:border-cyan-500/35 hover:bg-white/[0.05] ts-focus-ring"
            >
              <div className="flex items-start gap-3">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl ring-1 ring-white/10">
                  <ImageWithFallback
                    src={team.avatarUrl}
                    alt=""
                    className="h-full w-full object-cover transition group-hover:scale-[1.03]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-white group-hover:text-cyan-100">{team.name}</div>
                  <div className="mt-1 line-clamp-2 text-xs text-white/55">{team.bio || "No bio yet."}</div>
                  <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-white/45">
                    <span>{team.members.length} members</span>
                    <span>·</span>
                    <span>{formatCount(followers)} team followers</span>
                    {leader ? (
                      <>
                        <span>·</span>
                        <span>Leader: {leader.userId.slice(0, 8)}…</span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
