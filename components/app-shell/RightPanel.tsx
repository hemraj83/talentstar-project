"use client"

import Link from "next/link"
import { creators, videos } from "@/data/videos"
import { formatCount } from "@/lib/format"
import ShortsRightPanelFeed from "@/components/ShortsRightPanelFeed"
import type { ShortVideo } from "@/components/ShortVideoCard"
import { useMemo } from "react"
import { usePathname } from "next/navigation"

export default function RightPanel() {
  const pathname = usePathname()
  const isShortsPage = pathname?.startsWith("/shorts")
  const shortsItems: ShortVideo[] = useMemo(
    () =>
      [
        {
          id: "rs1",
          videoUrl: "/videos/dance.mp4",
          user: { handle: "dancestar" },
          likes: 142110,
          comments: 11140,
          caption: "Neon choreo cut — cinematic transitions, tight timing.",
          music: "♪ Neon Pulse — Original audio",
        },
        {
          id: "rs2",
          videoUrl: "/videos/singer.mp4",
          user: { handle: "talentkid" },
          likes: 92410,
          comments: 8421,
          caption: "One-take vocal run. Headphones recommended.",
          music: "♪ Studio Take — Original audio",
        },
        {
          id: "rs3",
          videoUrl: "/videos/drum.mp4",
          user: { handle: "rhythmfox" },
          likes: 51992,
          comments: 4041,
          caption: "90 seconds of pure energy. Watch the hands.",
          music: "♪ Breakbeat — Original audio",
        },
      ] as ShortVideo[],
    [],
  )
  return (
    <aside className="hidden w-[300px] shrink-0 xl:block">
      <div className="space-y-4 py-2">
        {!isShortsPage ? (
          <div className="ts-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">Shorts</div>
              <Link
                href="/shorts"
                className="text-xs font-semibold text-[var(--ts-accent)] hover:underline ts-focus-ring"
              >
                Watch
              </Link>
            </div>
            <div className="mt-3">
              <ShortsRightPanelFeed items={shortsItems} />
            </div>
          </div>
        ) : null}

        <div className="ts-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold">Trending creators</div>
            <Link
              href="/trending"
              className="text-xs font-semibold text-[var(--ts-accent)] hover:underline ts-focus-ring"
            >
              View all
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {creators.slice(0, 4).map((c) => (
              <Link
                key={c.id}
                href={`/profile/${c.handle}`}
                className="flex items-center justify-between rounded-xl px-2 py-2 transition hover:bg-white/5 ts-focus-ring"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/5 ring-1 ring-white/10">
                    <span className="text-xs font-semibold text-white">
                      {c.displayName
                        .split(" ")
                        .slice(0, 2)
                        .map((s) => s[0])
                        .join("")}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{c.displayName}</div>
                    <div className="truncate text-xs text-[var(--ts-text-2)]">
                      {formatCount(c.followers)} followers
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--ts-accent-2)]/15 px-3 py-2 text-xs font-semibold text-white ring-1 ring-[var(--ts-accent-2)]/25">
                  Follow
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </aside>
  )
}

