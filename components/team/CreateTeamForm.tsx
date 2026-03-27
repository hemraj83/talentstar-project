"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useClientUserId } from "@/lib/useClientUserId"

export default function CreateTeamForm() {
  const router = useRouter()
  const { userId, ready } = useClientUserId()
  const [name, setName] = useState("")
  const [bio, setBio] = useState("")
  const [slug, setSlug] = useState("")
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle")
  const [errorMessage, setErrorMessage] = useState("")

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!userId || !name.trim()) return
    setStatus("saving")
    setErrorMessage("")
    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          bio: bio.trim(),
          slug: slug.trim() || undefined,
          userId,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus("error")
        setErrorMessage(data.error ?? "Could not create team")
        return
      }
      const team = data.team as { slug: string }
      router.push(`/team/${encodeURIComponent(team.slug)}`)
    } catch {
      setStatus("error")
      setErrorMessage("Network error")
    } finally {
      setStatus("idle")
    }
  }

  return (
    <form onSubmit={onSubmit} className="ts-card max-w-xl space-y-4 rounded-[var(--ts-radius)] p-6">
      <div>
        <label className="text-xs font-semibold text-white/75">Team name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1.5 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white"
          placeholder="e.g. Neon Syndicate"
          required
        />
      </div>
      <div>
        <label className="text-xs font-semibold text-white/75">URL slug (optional)</label>
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          className="mt-1.5 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white"
          placeholder="auto from name if empty"
        />
      </div>
      <div>
        <label className="text-xs font-semibold text-white/75">Mission / bio</label>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className="mt-1.5 min-h-[100px] w-full resize-none rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white"
          placeholder="What does your crew stand for?"
        />
      </div>
      {errorMessage ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
          {errorMessage}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={!ready || !userId || status === "saving" || !name.trim()}
        className="w-full rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 py-3 text-sm font-semibold text-white disabled:opacity-40"
      >
        {status === "saving" ? "Creating…" : "Create team — you become Leader"}
      </button>
      {!ready ? <p className="text-xs text-white/45">Loading your user id…</p> : null}
    </form>
  )
}
