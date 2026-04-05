"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams } from "next/navigation"
import { getClientFirestore } from "@/lib/firebase/client"
import useAnonUserId from "@/lib/useAnonUserId"
import {
  followUser,
  getFollowState,
  getUserByUid,
  getUserByUsername,
  unfollowUser,
  updateOwnProfile,
  type UserProfileDoc,
} from "@/lib/firebase/profile"
import EditProfileModal from "@/components/profile/EditProfileModal"
import type { TalentVideo } from "@/lib/types"
import { normalizeTalentVideo } from "@/lib/normalizeTalentVideo"
import MediumVideoCard from "@/components/home/MediumVideoCard"

type Props = { username?: string }

function initials(name: string) {
  const s = name.trim()
  if (!s) return "TS"
  const parts = s.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase()
  return s.slice(0, 2).toUpperCase()
}

export default function ProfileClient({ username }: Props) {
  const params = useParams()
  const routeUsername =
    typeof username === "string"
      ? username
      : (params?.handle as string | undefined) ??
        (params?.username as string | undefined) ??
        ""

  const currentUid = useAnonUserId()
  const db = useMemo(() => getClientFirestore(), [])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [profile, setProfile] = useState<UserProfileDoc | null>(null)
  const [targetUid, setTargetUid] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [following, setFollowing] = useState(false)
  const [tab, setTab] = useState<"videos" | "liked" | "saved">("videos")
  const [profileVideos, setProfileVideos] = useState<TalentVideo[]>([])
  const [videosOffset, setVideosOffset] = useState<number | null>(0)
  const [videosLoading, setVideosLoading] = useState(false)

  const isOwn = Boolean(currentUid && targetUid && currentUid === targetUid)

  const isFollowing = Boolean(currentUid && targetUid && !isOwn && following)

  const refresh = useCallback(async () => {
    const u = routeUsername.trim()
    if (!u) return
    setLoading(true)
    setError(null)
    try {
      const found = await getUserByUsername(db, u)
      if (!found) {
        setProfile(null)
        setTargetUid(null)
        setError("Profile not found")
        return
      }
      setProfile(found.data)
      setTargetUid(found.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load profile")
    } finally {
      setLoading(false)
    }
  }, [db, routeUsername])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Keep profile + follow state in sync.
  useEffect(() => {
    if (!targetUid) return
    void (async () => {
      const updated = await getUserByUid(db, targetUid)
      if (updated) setProfile(updated)

      if (currentUid && currentUid !== targetUid) {
        const f = await getFollowState(db, currentUid, targetUid)
        setFollowing(f)
      } else {
        setFollowing(false)
      }
    })().catch(() => {})
  }, [db, targetUid, currentUid])

  const onFollowToggle = useCallback(async () => {
    if (!currentUid || !targetUid || isOwn) return
    setActionBusy(true)
    setError(null)
    try {
      if (isFollowing) {
        await unfollowUser(db, currentUid, targetUid)
      } else {
        await followUser(db, currentUid, targetUid)
      }
      const updated = await getUserByUid(db, targetUid)
      if (updated) setProfile(updated)
      const f = await getFollowState(db, currentUid, targetUid)
      setFollowing(f)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed")
    } finally {
      setActionBusy(false)
    }
  }, [currentUid, targetUid, isOwn, isFollowing, db])

  const onSaveProfile = useCallback(
    async (v: { name: string; bio: string; profilePic: string }) => {
      if (!currentUid || !targetUid || !isOwn) return
      await updateOwnProfile(db, currentUid, v)
      const updated = await getUserByUid(db, targetUid)
      if (updated) setProfile(updated)
    },
    [db, currentUid, targetUid, isOwn],
  )

  const loadProfileVideos = useCallback(
    async (append: boolean) => {
      if (!targetUid || videosLoading) return
      const start = append ? videosOffset : 0
      if (start == null) return
      setVideosLoading(true)
      try {
        const res = await fetch(`/api/videos/by-user?uid=${encodeURIComponent(targetUid)}&limit=12&offset=${start}`)
        if (!res.ok) return
        const data = (await res.json()) as { videos?: TalentVideo[]; nextOffset?: number | null }
        const incoming = Array.isArray(data.videos) ? data.videos.map(normalizeTalentVideo) : []
        setProfileVideos((prev) => (append ? [...prev, ...incoming] : incoming))
        setVideosOffset(typeof data.nextOffset === "number" ? data.nextOffset : null)
      } finally {
        setVideosLoading(false)
      }
    },
    [targetUid, videosLoading, videosOffset],
  )

  useEffect(() => {
    if (!targetUid) return
    setProfileVideos([])
    setVideosOffset(0)
  }, [targetUid])

  useEffect(() => {
    if (tab !== "videos" || !targetUid || profileVideos.length > 0) return
    void loadProfileVideos(false)
  }, [tab, targetUid, profileVideos.length, loadProfileVideos])

  if (loading) {
    return (
      <div className="ts-card rounded-3xl p-6">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 shrink-0 rounded-full ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
          <div className="flex-1 space-y-2">
            <div className="h-5 w-48 max-w-full rounded ts-skeleton" />
            <div className="h-4 w-64 max-w-full rounded ts-skeleton" />
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-16 rounded-2xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
          ))}
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <div key={k} className="space-y-2">
              <div className="aspect-video w-full overflow-hidden rounded-xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
              <div className="h-3 w-3/4 rounded ts-skeleton" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error && !profile) {
    return (
      <div className="ts-card rounded-3xl p-6">
        <div className="text-sm font-semibold text-white">Profile</div>
        <div className="mt-2 text-sm text-red-200">{error}</div>
      </div>
    )
  }

  if (!profile || !targetUid) {
    return (
      <div className="ts-card rounded-3xl p-6">
        <div className="text-sm font-semibold text-white">Profile not found</div>
      </div>
    )
  }

  const followerCount = typeof profile.followersCount === "number" ? profile.followersCount : 0
  const followingCount = typeof profile.followingCount === "number" ? profile.followingCount : 0

  return (
    <div className="space-y-6">
      <div className="ts-card overflow-hidden rounded-3xl p-0">
        <div className="relative">
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(120,80,255,0.18),_transparent_55%)]"
            aria-hidden
          />
          <div className="relative p-6">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div className="flex items-center gap-4">
                <div className="relative h-20 w-20 shrink-0">
                  <div
                    className="absolute inset-0 rounded-full bg-gradient-to-br from-violet-500/90 via-fuchsia-500/70 to-sky-400/70"
                    aria-hidden
                  />
                  <div className="absolute inset-[2px] overflow-hidden rounded-full bg-[var(--ts-bg-2)] ring-1 ring-white/10">
                    {profile.profilePic ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.profilePic}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : null}
                    <div
                      className={
                        profile.profilePic
                          ? "sr-only flex h-full w-full items-center justify-center bg-white/10 text-lg font-extrabold text-white"
                          : "flex h-full w-full items-center justify-center bg-white/10 text-lg font-extrabold text-white"
                      }
                    >
                      {initials(profile.name || profile.username)}
                    </div>
                  </div>
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="truncate text-2xl font-extrabold tracking-tight text-white">
                      @{profile.username}
                    </div>
                    {profile.isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-xs font-semibold text-sky-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-300" aria-hidden />
                        Verified
                      </span>
                    ) : null}
                  </div>
                  <div className="truncate text-sm font-semibold text-white/85">{profile.name}</div>
                  <div className="mt-1 max-w-[52ch] text-sm leading-relaxed text-white/55">
                    {profile.bio || "—"}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                {isOwn ? (
                  <button
                    type="button"
                    className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:bg-violet-500 active:scale-[0.99] disabled:opacity-40"
                    onClick={() => setEditOpen(true)}
                  >
                    Edit Profile
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!currentUid || actionBusy}
                    className={
                      isFollowing
                        ? "rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 active:scale-[0.99] disabled:opacity-40"
                        : "rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:bg-violet-500 active:scale-[0.99] disabled:opacity-40"
                    }
                    onClick={() => void onFollowToggle()}
                  >
                    {actionBusy ? "Please wait…" : isFollowing ? "Unfollow" : "Follow"}
                  </button>
                )}
              </div>
            </div>

            {error ? (
              <div className="mt-4 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {error}
              </div>
            ) : null}

            <div className="mt-6 grid grid-cols-3 gap-3">
              <Stat label="Followers" value={String(followerCount)} />
              <Stat label="Following" value={String(followingCount)} />
              <Stat
                label="Coins"
                value={String(typeof profile.coins === "number" ? profile.coins : 0)}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 bg-black/10">
          <div className="flex items-center gap-1 px-3 py-2 sm:px-6">
            <TabButton active={tab === "videos"} onClick={() => setTab("videos")}>
              Videos
            </TabButton>
            <TabButton active={tab === "liked"} onClick={() => setTab("liked")}>
              Liked
            </TabButton>
            <TabButton active={tab === "saved"} onClick={() => setTab("saved")}>
              Saved
            </TabButton>
          </div>
        </div>

        <div className="p-6">
          {tab === "videos" ? (
            <VideosPanel
              videos={profileVideos}
              loading={videosLoading}
              canLoadMore={videosOffset != null}
              onLoadMore={() => void loadProfileVideos(true)}
            />
          ) : tab === "liked" ? (
            <EmptyPanel title="Liked" subtitle="Liked videos will appear here." />
          ) : (
            <EmptyPanel title="Saved" subtitle="Saved videos will appear here." />
          )}
        </div>
      </div>

      <EditProfileModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        initial={{
          name: profile.name ?? "",
          bio: profile.bio ?? "",
          profilePic: profile.profilePic ?? "",
        }}
        onSave={onSaveProfile}
      />
    </div>
  )
}

function VideosPanel({
  videos,
  loading,
  canLoadMore,
  onLoadMore,
}: {
  videos: TalentVideo[]
  loading: boolean
  canLoadMore: boolean
  onLoadMore: () => void
}) {
  if (!loading && videos.length === 0) {
    return <EmptyPanel title="Videos" subtitle="No uploads yet." />
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {videos.map((video) => (
          <MediumVideoCard key={video.id} video={video} />
        ))}
      </div>
      {canLoadMore ? (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={loading}
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white/90 hover:bg-white/10 disabled:opacity-60"
        >
          {loading ? "Loading..." : "Load more"}
        </button>
      ) : null}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="group rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:bg-white/10">
      <div className="text-xs font-semibold text-white/55">{label}</div>
      <div className="mt-2 truncate text-lg font-extrabold tracking-tight text-white transition group-hover:translate-y-[-1px]">
        {value}
      </div>
    </div>
  )
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? "rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15"
          : "rounded-xl px-3 py-2 text-sm font-semibold text-white/60 transition hover:bg-white/10 hover:text-white"
      }
    >
      {children}
    </button>
  )
}

function EmptyPanel({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
      <div className="text-sm font-semibold text-white">{title}</div>
      <div className="mt-1 text-sm text-white/55">{subtitle}</div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <div
            key={k}
            className="aspect-[9/16] rounded-2xl border border-white/10 bg-black/20 transition hover:bg-black/30"
          />
        ))}
      </div>
    </div>
  )
}

