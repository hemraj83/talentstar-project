"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { FaArrowDown, FaArrowUp, FaHeart, FaReply, FaThumbtack } from "react-icons/fa"
import type { Comment } from "@/data/comments"
import { formatCount } from "@/lib/format"
import useAnonUserId from "@/lib/useAnonUserId"
import FanBadge from "@/components/tip/FanBadge"

type SortMode = "top" | "newest"
const POPULAR_THRESHOLD = 10
const REPLIES_PER_PAGE = 5

export default function CommentSection({
  videoId,
  creatorId,
  initialComments,
}: {
  videoId: string
  creatorId?: string
  initialComments: Comment[]
}) {
  const userId = useAnonUserId()
  const [sort, setSort] = useState<SortMode>("newest")
  const [draft, setDraft] = useState("")
  const [local, setLocal] = useState<Comment[]>(initialComments)
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [posting, setPosting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [offset, setOffset] = useState(initialComments.filter((c) => !c.parentId).length)

  const fetchComments = useCallback(
    async (sortOverride?: SortMode, offsetOverride?: number) => {
      const s = sortOverride ?? sort
      const o = offsetOverride ?? 0
      const res = await fetch(
        `/api/comments?videoId=${encodeURIComponent(videoId)}&sort=${s}&limit=20&offset=${o}`,
      )
      if (!res.ok) return { comments: [], hasMore: false }
      const data = (await res.json()) as { comments: Comment[]; hasMore?: boolean }
      return {
        comments: Array.isArray(data.comments) ? data.comments : [],
        hasMore: data.hasMore ?? false,
      }
    },
    [videoId, sort],
  )

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const { comments, hasMore } = await fetchComments(sort, 0)
      if (!cancelled) {
        if (comments.length) setLocal(comments)
        setHasMore(hasMore)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [videoId, sort, fetchComments])

  const byParent = useMemo(() => {
    const map = new Map<string | null, Comment[]>()
    for (const c of local) {
      const key = c.parentId
      const arr = map.get(key) ?? []
      arr.push(c)
      map.set(key, arr)
    }
    return map
  }, [local])

  const topLevel = byParent.get(null) ?? []
  const pinned = topLevel.find((c) => c.pinned)
  const rest = topLevel.filter((c) => !c.pinned)

  async function loadMore() {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const { comments: next, hasMore: more } = await fetchComments(sort, offset)
      setHasMore(more)
      setOffset((o) => o + 20)
      if (next.length) {
        const existingIds = new Set(local.map((c) => c.id))
        const newComments = next.filter((c) => !existingIds.has(c.id))
        if (newComments.length) setLocal((prev) => [...prev, ...newComments])
      }
    } finally {
      setLoadingMore(false)
    }
  }

  async function post() {
    const message = draft.trim()
    if (!message || posting || !userId) return
    setPosting(true)
    setErrorMessage(null)
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          message,
          parentId: replyTo?.id ?? null,
          userId,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        if (res.status === 429 && typeof data?.retryAfterSeconds === "number") {
          setErrorMessage(`Slow down. Try again in ${data.retryAfterSeconds}s.`)
        } else {
          setErrorMessage(data?.error ?? "Failed to post comment.")
        }
        return
      }
      const data = (await res.json()) as { comment: Comment }
      if (data.comment) setLocal((prev) => [data.comment, ...prev])
    } finally {
      setPosting(false)
    }
    setDraft("")
    setReplyTo(null)
  }

  return (
    <div className="ts-card rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-white">Comments</div>
          <div className="text-xs text-[var(--ts-text-2)]">
            Threaded replies • Like comments • Sort
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSort("top")}
            className={[
              "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ring-1 transition ts-focus-ring",
              sort === "top"
                ? "bg-white/7 text-white ring-white/10"
                : "bg-white/3 text-white/70 ring-white/5 hover:bg-white/5",
            ].join(" ")}
          >
            <FaArrowUp className="text-[11px]" /> Top
          </button>
          <button
            onClick={() => setSort("newest")}
            className={[
              "inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ring-1 transition ts-focus-ring",
              sort === "newest"
                ? "bg-white/7 text-white ring-white/10"
                : "bg-white/3 text-white/70 ring-white/5 hover:bg-white/5",
            ].join(" ")}
          >
            <FaArrowDown className="text-[11px]" /> Newest
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-white/5 bg-white/[0.03] p-3">
        {errorMessage ? (
          <div className="mb-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-red-300">
            {errorMessage}
          </div>
        ) : null}
        {replyTo ? (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-black/20 px-3 py-2 text-xs text-white/75 ring-1 ring-white/5">
            <div className="min-w-0 truncate">
              Replying to <span className="font-semibold">@{replyTo.authorHandle}</span>
            </div>
            <button
              onClick={() => setReplyTo(null)}
              className="rounded-lg bg-white/5 px-2 py-1 text-[11px] font-semibold text-white/80 hover:bg-white/10 ts-focus-ring"
            >
              Cancel
            </button>
          </div>
        ) : null}

        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write a comment…"
          className="min-h-[88px] w-full resize-none rounded-2xl bg-transparent p-2 text-sm text-white placeholder:text-white/35 focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-end gap-2">
          <button
            onClick={() => void post()}
            disabled={posting}
            className="rounded-xl bg-[var(--ts-accent-2)] px-4 py-2 text-xs font-semibold text-white shadow-[0_14px_34px_rgba(255,59,92,0.22)] transition hover:translate-y-[-1px] ts-focus-ring"
          >
            Post
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {pinned ? (
          <Thread
            key={pinned.id}
            comment={pinned}
            replies={byParent.get(pinned.id) ?? []}
            onReply={() => setReplyTo(pinned)}
            videoId={videoId}
            userId={userId}
            creatorId={creatorId}
            isPinned
            onPinSuccess={async () => {
              const res = await fetch(
                `/api/comments?videoId=${encodeURIComponent(videoId)}&sort=${sort}&limit=50&offset=0`,
              )
              if (!res.ok) return
              const data = (await res.json().catch(() => null)) as { comments?: Comment[] } | null
              const fresh = data?.comments
              if (Array.isArray(fresh)) setLocal(fresh)
            }}
          />
        ) : null}
        {rest.map((c) => (
          <Thread
            key={c.id}
            comment={c}
            replies={byParent.get(c.id) ?? []}
            onReply={() => setReplyTo(c)}
            videoId={videoId}
            userId={userId}
            creatorId={creatorId}
            onPinSuccess={async () => {
              const res = await fetch(
                `/api/comments?videoId=${encodeURIComponent(videoId)}&sort=${sort}&limit=50&offset=0`,
              )
              if (!res.ok) return
              const data = (await res.json().catch(() => null)) as { comments?: Comment[] } | null
              const fresh = data?.comments
              if (Array.isArray(fresh)) setLocal(fresh)
            }}
          />
        ))}
      </div>

      {hasMore && (
        <div className="mt-4 flex justify-center">
          <button
            onClick={() => void loadMore()}
            disabled={loadingMore}
            className="rounded-xl bg-white/5 px-6 py-2 text-sm font-semibold text-white/80 ring-1 ring-white/10 transition hover:bg-white/10 disabled:opacity-50 ts-focus-ring"
          >
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}
    </div>
  )
}

function Thread({
  comment,
  replies,
  onReply,
  videoId,
  userId,
  creatorId,
  isPinned,
  onPinSuccess,
}: {
  comment: Comment
  replies: Comment[]
  onReply: () => void
  videoId: string
  userId?: string | null
  creatorId?: string
  isPinned?: boolean
  onPinSuccess?: () => void | Promise<void>
}) {
  const [liked, setLiked] = useState(false)
  const [likes, setLikes] = useState(comment.likes)
  const [repliesCollapsed, setRepliesCollapsed] = useState(true)
  const [pinning, setPinning] = useState(false)

  const isPopular = likes >= POPULAR_THRESHOLD
  const canPin = isPinned || (userId && creatorId === "upload")

  useEffect(() => {
    if (!userId) return
    fetch(`/api/comments/like?commentId=${encodeURIComponent(comment.id)}&userId=${encodeURIComponent(userId)}`)
      .then((r) => r.ok && r.json())
      .then((d) => d?.liked === true && setLiked(true))
      .catch(() => {})
  }, [comment.id, userId])

  async function toggleLike() {
    if (!userId) return
    setLiked((v) => !v)
    setLikes((n) => n + (liked ? -1 : 1))
    try {
      const res = await fetch("/api/comments/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commentId: comment.id, userId }),
      })
      if (res.ok) {
        const data = (await res.json()) as { totalLikes: number }
        if (typeof data.totalLikes === "number") setLikes(data.totalLikes)
      }
    } catch {
      setLiked((v) => !v)
      setLikes((n) => n + (liked ? 1 : -1))
    }
  }

  async function togglePin() {
    if (!canPin || pinning) return
    setPinning(true)
    try {
      const res = await fetch("/api/comments/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          commentId: isPinned ? null : comment.id,
          userId,
        }),
      })
      if (res.ok) await onPinSuccess?.()
    } finally {
      setPinning(false)
    }
  }

  function formatTimeAgo(iso: string) {
    const t = Date.parse(iso)
    if (!Number.isFinite(t)) return ""
    const deltaMs = Date.now() - t
    const mins = Math.floor(deltaMs / (1000 * 60))
    if (mins <= 0) return "just now"
    if (mins < 60) return `${mins}m ago`
    const hours = Math.floor(mins / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    return `${days}d ago`
  }

  const visibleReplies = repliesCollapsed ? replies.slice(0, REPLIES_PER_PAGE) : replies
  const hasHiddenReplies = replies.length > REPLIES_PER_PAGE
  const hiddenCount = replies.length - REPLIES_PER_PAGE

  return (
    <div
      className={[
        "rounded-2xl border p-3 transition",
        isPopular ? "border-[var(--ts-primary)]/30 bg-[var(--ts-primary)]/5" : "border-white/5 bg-white/[0.02]",
        isPinned ? "ring-1 ring-amber-500/40" : "",
      ].join(" ")}
    >
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/5 ring-1 ring-white/10">
          <span className="text-[11px] font-semibold text-white">
            {comment.authorName
              .split(" ")
              .slice(0, 2)
              .map((s) => s[0])
              .join("")}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {isPinned ? (
              <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                <FaThumbtack /> Pinned
              </span>
            ) : null}
            {isPopular && !isPinned ? (
              <span className="rounded bg-[var(--ts-primary)]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ts-primary)]">
                Popular
              </span>
            ) : null}
            <span className="text-xs font-semibold text-white">{comment.authorName}</span>
            <span className="text-xs text-[var(--ts-text-2)]">@{comment.authorHandle}</span>
            {comment.userId && creatorId && (
              <FanBadge userId={comment.userId} creatorId={creatorId} size="sm" />
            )}
            <span className="text-xs text-white/35" suppressHydrationWarning>
              • {formatTimeAgo(comment.createdAtISO)}
            </span>
          </div>
          <div className="mt-1 text-sm text-white/90">{comment.message}</div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-white/70">
            <button
              onClick={() => void toggleLike()}
              className="inline-flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5 ts-focus-ring"
              aria-label="Like comment"
            >
              <FaHeart className={liked ? "text-[var(--ts-accent)] fill-[var(--ts-accent)]" : "text-white/40"} />
              {formatCount(Math.max(0, likes))}
            </button>
            <button
              onClick={onReply}
              className="inline-flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5 ts-focus-ring"
              aria-label="Reply"
            >
              <FaReply className="text-white/40" /> Reply
            </button>
            {canPin ? (
              <button
                onClick={() => void togglePin()}
                disabled={pinning}
                className="inline-flex items-center gap-2 rounded-xl px-2 py-1 hover:bg-white/5 ts-focus-ring disabled:opacity-50"
                aria-label={isPinned ? "Unpin" : "Pin"}
              >
                <FaThumbtack className={isPinned ? "text-amber-400" : "text-white/40"} />
                {isPinned ? "Unpin" : "Pin"}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {replies.length ? (
        <div className="mt-3 space-y-2 border-l border-white/10 pl-4">
          {visibleReplies.map((r) => (
            <Thread
              key={r.id}
              comment={r}
              replies={[]}
              onReply={onReply}
              videoId={videoId}
              userId={userId}
              creatorId={creatorId}
              onPinSuccess={onPinSuccess}
            />
          ))}
          {hasHiddenReplies && repliesCollapsed ? (
            <button
              onClick={() => setRepliesCollapsed(false)}
              className="text-xs font-semibold text-[var(--ts-primary)] hover:underline"
            >
              View {hiddenCount} more {hiddenCount === 1 ? "reply" : "replies"}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
