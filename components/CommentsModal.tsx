"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { FaPaperPlane, FaTimes } from "react-icons/fa"
import { createClientId } from "@/lib/clientId"

export type ShortComment = {
  id: string
  user: { handle: string }
  message: string
  createdAtISO: string
  likes: number
}

export default function CommentsModal({
  open,
  onClose,
  caption,
  initialComments,
  onAddComment,
}: {
  open: boolean
  onClose: () => void
  caption?: string
  initialComments: ShortComment[]
  onAddComment?:
    | ((message: string) => Promise<ShortComment | null> | ShortComment | null)
    | undefined
}) {
  const sheetRef = useRef<HTMLDivElement | null>(null)
  const [draft, setDraft] = useState("")
  const [comments, setComments] = useState<ShortComment[]>(initialComments)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setComments(initialComments)
  }, [initialComments])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    if (open) document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => inputRef.current?.focus(), 50)
    return () => window.clearTimeout(t)
  }, [open])

  const count = useMemo(() => comments.length, [comments])

  async function submit() {
    const message = draft.trim()
    if (!message) return
    setSubmitting(true)
    setError(null)
    try {
      if (onAddComment) {
        const maybe = await onAddComment(message)
        if (maybe) {
          setComments((prev) => [maybe, ...prev])
          setDraft("")
          return
        }
      }

      // Fallback optimistic local comment.
      setComments((prev) => [
        {
          id: createClientId("local"),
          user: { handle: "you" },
          message,
          createdAtISO: new Date().toISOString(),
          likes: 0,
        },
        ...prev,
      ])
      setDraft("")
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to add comment."
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[80]">
      <button
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
        aria-label="Close comments"
      />

      <div
        ref={sheetRef}
        className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-[680px] rounded-t-3xl border border-white/10 bg-[rgba(24,24,24,0.92)] p-4 backdrop-blur-xl"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">
              Comments <span className="text-white/45">({count})</span>
            </div>
            {caption ? (
              <div className="mt-1 line-clamp-2 text-xs text-white/65">
                {caption}
              </div>
            ) : null}
          </div>
          <button
            className="grid h-10 w-10 place-items-center rounded-2xl bg-white/5 text-white/80 ring-1 ring-white/10 hover:bg-white/10 ts-focus-ring"
            onClick={onClose}
            aria-label="Close"
          >
            <FaTimes />
          </button>
        </div>

        {error ? (
          <div className="mt-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        ) : null}

        <div className="mt-3 max-h-[52vh] space-y-2 overflow-auto pr-1 ts-scrollbar">
          {comments.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-white/5 bg-white/[0.03] px-3 py-2"
            >
              <div className="text-xs font-semibold text-white/80">
                @{c.user.handle}
              </div>
              <div className="text-sm text-white/90">{c.message}</div>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/20 p-2">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit()
            }}
            placeholder="Add a comment…"
            disabled={submitting}
            className="w-full bg-transparent px-2 py-2 text-sm text-white placeholder:text-white/35 focus:outline-none disabled:opacity-60"
          />
          <button
            onClick={() => void submit()}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--ts-accent-2)] text-white shadow-[0_14px_34px_rgba(255,59,92,0.22)] transition hover:translate-y-[-1px] ts-focus-ring"
            aria-label="Send"
            disabled={submitting}
          >
            <FaPaperPlane className="text-[13px]" />
          </button>
        </div>
      </div>
    </div>
  )
}

