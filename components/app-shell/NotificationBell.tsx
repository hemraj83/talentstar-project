"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { FaBell } from "react-icons/fa"
import { useMounted } from "@/hooks/useMounted"
import useAnonUserId from "@/lib/useAnonUserId"
import { creators } from "@/data/videos"
import type { Notification } from "@/lib/notificationStore"
import { refreshAuthSession, CREDENTIALS_INCLUDE } from "@/lib/sessionClient"

function formatTimeAgo(iso: string, nowMs: number) {
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ""
  const deltaMs = nowMs - t
  const mins = Math.floor(deltaMs / (1000 * 60))
  if (mins <= 0) return "just now"
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function getNotificationMessage(n: Notification): string {
  const actorName =
    n.type === "new_follower"
      ? "Someone"
      : creators.find((c) => c.id === n.actorId)?.displayName ?? "Someone"
  switch (n.type) {
    case "new_follower":
      return `${actorName} started following you`
    case "new_video":
      return `${actorName} posted a new video`
    case "like":
      return `${actorName} liked your video`
    case "comment":
      return `${actorName} commented on your video`
    default:
      return "New activity"
  }
}

function getNotificationHref(n: Notification): string {
  if (n.videoId) return `/video/${n.videoId}`
  if (n.type === "new_follower") return "/"
  const creator = creators.find((c) => c.id === n.actorId)
  return creator ? `/profile/${creator.handle}` : "/"
}

export default function NotificationBell() {
  const mounted = useMounted()
  const userId = useAnonUserId()
  const ready = mounted && Boolean(userId)
  const [open, setOpen] = useState(false)
  /** Snapshot keyed by userId so the first render after `userId` appears never shows “empty” before fetch. */
  const [snapshot, setSnapshot] = useState<{
    userId: string
    notifications: Notification[]
    unreadCount: number
  } | null>(null)
  const [nowMs, setNowMs] = useState<number | null>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const fetchNotifications = useCallback(async () => {
    if (!userId) return
    try {
      let res = await fetch("/api/notifications?limit=20&offset=0", {
        credentials: CREDENTIALS_INCLUDE,
      })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/notifications?limit=20&offset=0", {
          credentials: CREDENTIALS_INCLUDE,
        })
      }
      if (res.ok) {
        const data = (await res.json()) as { notifications: Notification[]; unreadCount: number }
        setSnapshot({
          userId,
          notifications: data.notifications ?? [],
          unreadCount: data.unreadCount ?? 0,
        })
      }
    } catch {
      /* ignore */
    }
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setSnapshot(null)
      return
    }
    void fetchNotifications()
    const interval = setInterval(() => void fetchNotifications(), 60_000)
    return () => clearInterval(interval)
  }, [userId, fetchNotifications])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener("click", onClickOutside)
    return () => document.removeEventListener("click", onClickOutside)
  }, [open])

  useEffect(() => {
    if (!open) {
      setNowMs(null)
      return
    }
    const tick = () => setNowMs(Date.now())
    tick()
    const id = window.setInterval(tick, 30_000)
    return () => window.clearInterval(id)
  }, [open])

  async function handleOpen() {
    setOpen((v) => !v)
    if (!open && userId && unreadCount > 0) {
      try {
        let readRes = await fetch("/api/notifications/read", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ markAll: true }),
        })
        if (readRes.status === 401) {
          await refreshAuthSession()
          readRes = await fetch("/api/notifications/read", {
            method: "POST",
            credentials: CREDENTIALS_INCLUDE,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ markAll: true }),
          })
        }
        if (readRes.ok) {
          setSnapshot((prev) =>
            prev && prev.userId === userId
              ? {
                  ...prev,
                  unreadCount: 0,
                  notifications: prev.notifications.map((n) => ({ ...n, read: true })),
                }
              : prev,
          )
        }
      } catch {
        // ignore
      }
    }
  }

  const feedOk = Boolean(userId && snapshot && snapshot.userId === userId)
  const unreadCount =
    userId && snapshot && snapshot.userId === userId ? snapshot.unreadCount : 0
  const notifications =
    userId && snapshot && snapshot.userId === userId ? snapshot.notifications : []
  const badgeVisible = ready && unreadCount > 0
  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount || 0)
  const listLoading = ready && !feedOk

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        disabled={!ready}
        onClick={() => void handleOpen()}
        className="relative grid h-10 w-10 shrink-0 place-items-center rounded-[var(--ts-radius)] bg-white/5 ring-1 ring-white/10 transition hover:bg-white/10 enabled:hover:bg-white/10 disabled:cursor-default disabled:opacity-90 ts-focus-ring"
        aria-label="Notifications"
        aria-busy={!ready}
        data-expanded={open ? "true" : "false"}
      >
        {!ready ? (
          <span className="h-5 w-5 rounded-md bg-white/15" aria-hidden />
        ) : (
          <FaBell className="h-4 w-4 text-white/80" aria-hidden />
        )}
        <span
          className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ts-primary)] px-1.5 text-[10px] font-bold text-white transition-opacity duration-150"
          style={{ opacity: badgeVisible ? 1 : 0 }}
          aria-hidden={!badgeVisible}
        >
          {badgeText}
        </span>
      </button>

      <div
        className="absolute right-0 top-full z-50 mt-2 w-[min(360px,90vw)] overflow-hidden rounded-2xl border border-white/10 bg-[var(--ts-bg-card)] shadow-xl transition-opacity duration-150"
        style={{
          pointerEvents: open && ready ? "auto" : "none",
          opacity: open && ready ? 1 : 0,
          visibility: open && ready ? "visible" : "hidden",
        }}
        aria-hidden={!(open && ready)}
      >
        <div className="border-b border-white/5 px-4 py-3">
          <div className="text-sm font-semibold text-white">Notifications</div>
        </div>
        <div className="max-h-[320px] overflow-auto ts-scrollbar">
          {!ready || listLoading ? (
            <div className="p-6">
              <div className="mx-auto h-4 w-[75%] max-w-[200px] rounded bg-white/10" />
              <div className="mx-auto mt-3 h-4 w-[50%] max-w-[140px] rounded bg-white/10" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-6 text-center text-sm text-white/50">No notifications yet</div>
          ) : (
            notifications.map((n) => (
              <Link
                key={n.id}
                href={getNotificationHref(n)}
                onClick={() => setOpen(false)}
                className={[
                  "block border-b border-white/5 px-4 py-3 transition hover:bg-white/5",
                  !n.read ? "bg-[var(--ts-primary)]/5" : "",
                ].join(" ")}
              >
                <div className="text-sm text-white/90">{getNotificationMessage(n)}</div>
                <div className="mt-1 text-xs text-white/45">
                  {nowMs !== null ? formatTimeAgo(n.createdAt, nowMs) : "—"}
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
