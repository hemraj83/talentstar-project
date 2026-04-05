"use client"

import { motion, useReducedMotion } from "framer-motion"
import { memo, useEffect, useMemo, useRef, useState } from "react"
import { FaPaperPlane, FaTimes } from "react-icons/fa"
import ShortsBottomSheet from "@/components/shorts/ShortsBottomSheet"
import { createClientId } from "@/lib/clientId"
import { instantTapSpring } from "@/lib/shortsEngagementMotion"

export type ShortComment = {
  id: string
  user: { handle: string }
  message: string
  createdAtISO: string
  likes: number
}

function CommentsModal({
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
  const [draft, setDraft] = useState("")
  const [comments, setComments] = useState<ShortComment[]>(initialComments)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const reduceMotion = useReducedMotion()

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
    const t = window.setTimeout(() => inputRef.current?.focus(), 120)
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

  const tapTarget = reduceMotion ? undefined : { scale: 0.93, opacity: 0.94 }
  const tapTransition = reduceMotion ? { duration: 0.01 } : instantTapSpring

  return (
    <ShortsBottomSheet
      open={open}
      onClose={onClose}
      tone="immersive"
      ariaLabel="Comments"
      title={
        <div className="flex items-start justify-between gap-3 pr-1">
          <div className="min-w-0 flex-1">
            <div className="text-base font-semibold tracking-tight text-white">
              Comments{" "}
              <span className="font-medium text-white/45">({count})</span>
            </div>
            {caption ? (
              <div className="mt-1 line-clamp-2 text-xs leading-snug text-white/60">
                {caption}
              </div>
            ) : null}
          </div>
          <motion.button
            type="button"
            whileTap={tapTarget}
            transition={tapTransition}
            className="grid h-10 w-10 shrink-0 touch-manipulation place-items-center rounded-2xl bg-white/[0.08] text-white/85 ring-1 ring-white/10 transition-colors duration-200 ease-out hover:bg-white/[0.12] active:brightness-110 ts-focus-ring"
            onClick={onClose}
            aria-label="Close comments"
          >
            <FaTimes className="text-sm" />
          </motion.button>
        </div>
      }
    >
      <div className="flex min-h-0 flex-col px-4 pt-1">
        {error ? (
          <div className="mb-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        ) : null}

        <div className="max-h-[min(52vh,420px)] space-y-2 overflow-y-auto overscroll-contain pr-1 ts-scrollbar">
          {comments.map((c) => (
            <motion.div
              key={c.id}
              initial={reduceMotion ? false : { opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: reduceMotion ? 0.01 : 0.2,
                delay: reduceMotion ? 0 : 0.04,
                ease: [0.2, 0.94, 0.22, 1],
              }}
              className="transform-gpu rounded-2xl border border-white/[0.06] bg-white/[0.04] px-3 py-2.5"
            >
              <div className="text-xs font-semibold text-white/80">@{c.user.handle}</div>
              <div className="mt-0.5 text-sm leading-snug text-white/90">{c.message}</div>
            </motion.div>
          ))}
        </div>

        <div className="mt-3 flex shrink-0 items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-2">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submit()
            }}
            placeholder="Add a comment…"
            disabled={submitting}
            className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none disabled:opacity-60"
          />
          <motion.button
            type="button"
            whileTap={tapTarget}
            transition={tapTransition}
            onClick={() => void submit()}
            className="inline-flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-2xl bg-[var(--ts-accent-2)] text-white shadow-[0_12px_28px_rgba(255,59,92,0.2)] ts-focus-ring"
            aria-label="Send"
            disabled={submitting}
          >
            <FaPaperPlane className="text-[13px]" />
          </motion.button>
        </div>
      </div>
    </ShortsBottomSheet>
  )
}

export default memo(CommentsModal)
