"use client"

import { useMemo, useState } from "react"
import { useClientUserId } from "@/lib/useClientUserId"
import { creators } from "@/data/videos"
import type { Team, TeamMember, TeamRole } from "@/lib/teamTypes"
import ImageWithFallback from "@/components/ui/ImageWithFallback"

function findLeaderClient(t: Team) {
  return t.members.find((m) => m.role === "leader")
}

function getMemberClient(t: Team, userId: string) {
  return t.members.find((m) => m.userId === userId)
}

const ROLE_OPTIONS: { id: TeamRole; label: string }[] = [
  { id: "leader", label: "Leader" },
  { id: "manager", label: "Manager" },
  { id: "player", label: "Player" },
]

function memberLabel(m: TeamMember) {
  if (m.creatorId) {
    const c = creators.find((x) => x.id === m.creatorId)
    if (c) return `@${c.handle}`
  }
  return m.userId.slice(0, 12) + (m.userId.length > 12 ? "…" : "")
}

export default function TeamManagePanel({
  slug,
  team,
}: {
  slug: string
  team: Team
}) {
  const { userId, ready } = useClientUserId()
  const [teamState, setTeamState] = useState(team)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const [addUserId, setAddUserId] = useState("")
  const [addRole, setAddRole] = useState<"player" | "manager">("player")
  const [addCreatorId, setAddCreatorId] = useState("")

  const me = useMemo(
    () => (userId ? getMemberClient(teamState, userId) : undefined),
    [teamState, userId],
  )
  const leader = findLeaderClient(teamState)
  const canManage = me?.role === "leader" || me?.role === "manager"
  const canEditRoles = me?.role === "leader"

  async function refresh(json: { team: Team }) {
    setTeamState(json.team)
  }

  async function addMember(e: React.FormEvent) {
    e.preventDefault()
    if (!userId || !addUserId.trim()) return
    setBusy(true)
    setErr(null)
    try {
      const res = await fetch(`/api/teams/${encodeURIComponent(slug)}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actorUserId: userId,
          userId: addUserId.trim(),
          role: addRole,
          creatorId: addCreatorId || undefined,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErr(data.error ?? "Could not add member")
        return
      }
      await refresh(data)
      setAddUserId("")
    } finally {
      setBusy(false)
    }
  }

  async function setRole(targetUserId: string, role: TeamRole) {
    if (!userId) return
    setBusy(true)
    setErr(null)
    try {
      const res = await fetch(`/api/teams/${encodeURIComponent(slug)}/members`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actorUserId: userId, targetUserId, role }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErr(data.error ?? "Role update failed")
        return
      }
      await refresh(data)
    } finally {
      setBusy(false)
    }
  }

  async function removeMember(targetUserId: string) {
    if (!userId) return
    if (!confirm("Remove this member from the team?")) return
    setBusy(true)
    setErr(null)
    try {
      const q = new URLSearchParams({
        actorUserId: userId,
        targetUserId,
      })
      const res = await fetch(
        `/api/teams/${encodeURIComponent(slug)}/members?${q.toString()}`,
        { method: "DELETE" },
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErr(data.error ?? "Remove failed")
        return
      }
      await refresh(data)
    } finally {
      setBusy(false)
    }
  }

  if (!ready || !userId) {
    return (
      <p className="text-sm text-white/50">Sign in context loading… refresh if you manage this team.</p>
    )
  }

  if (!canManage) {
    return (
      <p className="text-sm text-white/55">
        Only leaders and managers can add members. Your role: {me?.role ?? "guest"}.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {err ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {err}
        </div>
      ) : null}

      <form onSubmit={addMember} className="space-y-3 rounded-[var(--ts-radius)] border border-white/10 bg-white/[0.03] p-4">
        <div className="text-sm font-semibold text-white">Add member</div>
        <p className="text-xs text-white/50">
          Paste another user&apos;s TalentStar ID (from their browser storage key{" "}
          <code className="text-white/70">talentstar_user_id</code>) or add yourself on a second device for testing.
        </p>
        <input
          value={addUserId}
          onChange={(e) => setAddUserId(e.target.value)}
          placeholder="Member user ID"
          className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/35"
        />
        <div className="flex flex-wrap gap-2">
          <select
            value={addRole}
            onChange={(e) => setAddRole(e.target.value as "player" | "manager")}
            className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white"
          >
            <option value="player">Player</option>
            {me?.role === "leader" ? <option value="manager">Manager</option> : null}
          </select>
          <select
            value={addCreatorId}
            onChange={(e) => setAddCreatorId(e.target.value)}
            className="min-w-[180px] flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white"
          >
            <option value="">Link creator profile (optional)</option>
            {creators
              .filter((c) => c.id !== "upload")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  @{c.handle}
                </option>
              ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={busy || !addUserId.trim()}
          className="rounded-xl bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-40"
        >
          Add to team
        </button>
      </form>

      <div className="space-y-2">
        <div className="text-sm font-semibold text-white">Roster</div>
        <ul className="divide-y divide-white/10 rounded-[var(--ts-radius)] border border-white/10">
          {teamState.members.map((m) => (
            <li
              key={m.userId}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-sm"
            >
              <div className="flex min-w-0 items-center gap-3">
                {m.creatorId ? (
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full ring-1 ring-white/10">
                    <ImageWithFallback
                      src={creators.find((c) => c.id === m.creatorId)?.avatarUrl ?? "/avatars/placeholder.svg"}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold text-white">
                    {m.role[0]!.toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate font-medium text-white">{memberLabel(m)}</div>
                  <div className="text-xs text-white/45">{m.userId}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold capitalize text-white/90">
                  {m.role}
                </span>
                {canEditRoles && m.role !== "leader" ? (
                  <select
                    value={m.role}
                    onChange={(e) => void setRole(m.userId, e.target.value as TeamRole)}
                    disabled={busy}
                    className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-xs text-white"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                ) : null}
                {canManage && m.role !== "leader" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void removeMember(m.userId)}
                    className="text-xs font-semibold text-red-400 hover:underline"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
