"use client"

import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import type { LiveStream } from "@/lib/types"
import { creators } from "@/data/videos"
import { formatCount } from "@/lib/format"
import ImageWithFallback from "@/components/ui/ImageWithFallback"

export default function LiveRailCard({ stream }: { stream: LiveStream }) {
  const creator = creators.find((c) => c.id === stream.creatorId)
  const handle = creator?.handle ?? "creator"
  const displayName = creator?.displayName ?? `@${handle}`
  const viewers = typeof stream.viewers === "number" ? stream.viewers : 0
  const reduce = useReducedMotion()

  return (
    <Link
      href={`/live/${encodeURIComponent(stream.id)}`}
      className="group ts-focus-ring block"
      aria-label={`Live: ${stream.title}`}
    >
      <article className="overflow-hidden rounded-xl transition duration-200 hover:bg-white/[0.03]">
        <motion.div
          className="relative aspect-video w-full overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-white/[0.08]"
          whileHover={
            reduce
              ? undefined
              : {
                  scale: 1.05,
                  boxShadow:
                    "0 24px 48px -12px rgba(0,0,0,0.65), 0 0 0 1px rgba(239,68,68,0.15)",
                }
          }
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <ImageWithFallback
            src={stream.thumbnailUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1.5">
            <span className="relative inline-flex items-center gap-1.5 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white ring-1 ring-red-400/50">
              <motion.span
                className="relative h-2 w-2 rounded-full bg-white"
                aria-hidden
                animate={
                  reduce
                    ? undefined
                    : {
                        scale: [1, 1.35, 1],
                        opacity: [1, 0.85, 1],
                        boxShadow: [
                          "0 0 0 0 rgba(255,255,255,0.5)",
                          "0 0 12px 4px rgba(239,68,68,0.85)",
                          "0 0 0 0 rgba(255,255,255,0.5)",
                        ],
                      }
                }
                transition={{
                  duration: 1.6,
                  repeat: reduce ? 0 : Infinity,
                  ease: "easeInOut",
                }}
              />
              LIVE
            </span>
            <span className="rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-200">
              {formatCount(viewers)} viewers
            </span>
          </div>
        </motion.div>
        <div className="mt-2 flex gap-3 px-0.5 pb-1">
          <div className="relative mt-0.5 h-9 w-9 shrink-0 overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/10">
            <ImageWithFallback
              src={creator?.avatarUrl ?? "/avatars/placeholder.svg"}
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white">{stream.title}</h3>
            <p className="mt-1 truncate text-xs font-semibold text-zinc-300">{displayName}</p>
            <p className="mt-0.5 text-xs text-zinc-500">Live stream</p>
          </div>
        </div>
      </article>
    </Link>
  )
}
