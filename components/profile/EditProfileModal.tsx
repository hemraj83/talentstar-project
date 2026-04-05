"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

type Props = {
  open: boolean
  initial: { name: string; bio: string; profilePic: string }
  onClose: () => void
  onSave: (v: { name: string; bio: string; profilePic: string }) => Promise<void>
}

export default function EditProfileModal({ open, initial, onClose, onSave }: Props) {
  const [name, setName] = useState(initial.name)
  const [bio, setBio] = useState(initial.bio)
  const [profilePic, setProfilePic] = useState(initial.profilePic)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(initial.name)
    setBio(initial.bio)
    setProfilePic(initial.profilePic)
    setError(null)
  }, [open, initial.name, initial.bio, initial.profilePic])

  const canSave = useMemo(() => {
    return name.trim().length > 0
  }, [name])

  const submit = useCallback(async () => {
    if (!canSave || busy) return
    setBusy(true)
    setError(null)
    try {
      await onSave({
        name: name.trim(),
        bio: bio.trim(),
        profilePic: profilePic.trim(),
      })
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update profile")
    } finally {
      setBusy(false)
    }
  }, [canSave, busy, onSave, name, bio, profilePic, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[9999]">
      <button
        type="button"
        className="absolute inset-0 bg-black/55"
        aria-label="Close"
        onClick={onClose}
      />
      <div className="relative mx-auto mt-[10vh] w-[min(520px,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-[var(--ts-bg-2)]/95 p-5 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="text-base font-semibold text-white">Edit profile</div>
          <button
            type="button"
            className="rounded-lg px-3 py-1.5 text-sm font-semibold text-white/75 hover:bg-white/10"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {error ? (
          <div className="mt-3 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        ) : null}

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/55" htmlFor="ep-name">
              Full name
            </label>
            <input
              id="ep-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/25"
              placeholder="Full name"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-white/55" htmlFor="ep-bio">
              Bio
            </label>
            <textarea
              id="ep-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={4}
              className="w-full resize-none rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/25"
              placeholder="Tell people about you…"
            />
          </div>
          <div>
            <label
              className="mb-1.5 block text-xs font-medium text-white/55"
              htmlFor="ep-pic"
            >
              Profile picture URL
            </label>
            <input
              id="ep-pic"
              value={profilePic}
              onChange={(e) => setProfilePic(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/25"
              placeholder="https://…"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-40"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:bg-violet-500 disabled:opacity-40"
            onClick={() => void submit()}
            disabled={!canSave || busy}
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  )
}

