"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { FaBell } from "react-icons/fa"
import useAnonUserId from "@/lib/useAnonUserId"
import { creators } from "@/data/videos"
import type { Notification } from "@/lib/notificationStore"
import {
  bootstrapAuthSession,
  refreshAuthSession,
  CREDENTIALS_INCLUDE,
} from "@/lib/sessionClient"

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
  const userId = useAnonUserId()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const fetchNotifications = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    try {
      await bootstrapAuthSession(userId)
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
        setNotifications(data.notifications ?? [])
        setUnreadCount(data.unreadCount ?? 0)
      }
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    fetchNotifications()
    const interval = setInterval(fetchNotifications, 60_000)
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

  async function handleOpen() {
    setOpen((v) => !v)
    if (!open && userId && unreadCount > 0) {
      try {
        await bootstrapAuthSession(userId)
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
          setUnreadCount(0)
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
      } catch {
        // ignore
      }
    }
  }

  if (!userId) return null

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => void handleOpen()}
        className="relative grid h-10 w-10 place-items-center rounded-[var(--ts-radius)] bg-white/5 ring-1 ring-white/10 transition hover:bg-white/10 ts-focus-ring"
        aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ""}`}
      >
        <FaBell className="h-4 w-4 text-white/80" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ts-primary)] px-1.5 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[min(360px,90vw)] overflow-hidden rounded-2xl border border-white/10 bg-[var(--ts-bg-card)] shadow-xl">
          <div className="border-b border-white/5 px-4 py-3">
            <div className="text-sm font-semibold text-white">Notifications</div>
          </div>
          <div className="max-h-[320px] overflow-auto ts-scrollbar">
            {loading ? (
              <div className="p-6 text-center text-sm text-white/50">Loading…</div>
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
                  <div className="mt-1 text-xs text-white/45" suppressHydrationWarning>
                    {formatTimeAgo(n.createdAt)}
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
