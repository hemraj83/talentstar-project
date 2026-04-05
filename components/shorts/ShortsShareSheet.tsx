"use client"

import { motion, useReducedMotion } from "framer-motion"
import { memo, useCallback, useState } from "react"
import { FaCheck, FaCopy, FaShareAlt } from "react-icons/fa"
import ShortsBottomSheet from "@/components/shorts/ShortsBottomSheet"
import { instantTapSpring } from "@/lib/shortsEngagementMotion"

type Props = {
  open: boolean
  onClose: () => void
  url: string
  title: string
  caption?: string
}

function ShortsShareSheet({ open, onClose, url, title, caption }: Props) {
  const reduceMotion = useReducedMotion()
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      /* ignore */
    }
  }, [url])

  const handleSystemShare = useCallback(async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: title || "TalentStar",
          text: caption || title,
          url,
        })
        onClose()
        return
      }
    } catch {
      /* user cancel or unsupported */
    }
    await handleCopy()
  }, [caption, handleCopy, onClose, title, url])

  const tapTarget = reduceMotion ? undefined : { scale: 0.97, opacity: 0.95 }
  const tapTransition = reduceMotion ? { duration: 0.01 } : instantTapSpring

  return (
    <ShortsBottomSheet
      open={open}
      onClose={onClose}
      tone="light"
      ariaLabel="Share video"
      title={<span className="text-base font-semibold tracking-tight text-white">Share</span>}
    >
      <div className="flex flex-col gap-2 px-4 pt-2">
        <p className="mb-1 line-clamp-2 text-xs leading-snug text-white/55">{url}</p>
        <motion.button
          type="button"
          whileTap={tapTarget}
          transition={tapTransition}
          onClick={() => void handleSystemShare()}
          className="flex touch-manipulation items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3.5 text-left text-sm font-semibold text-white transition-[background-color,box-shadow] duration-200 ease-out hover:bg-white/[0.1] active:brightness-110 ts-focus-ring"
        >
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--ts-accent)]/20 text-[var(--ts-accent)]">
            <FaShareAlt className="h-4 w-4" aria-hidden />
          </span>
          <span>Share via…</span>
        </motion.button>
        <motion.button
          type="button"
          whileTap={tapTarget}
          transition={tapTransition}
          onClick={() => void handleCopy()}
          className="flex touch-manipulation items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3.5 text-left text-sm font-semibold text-white transition-[background-color,box-shadow] duration-200 ease-out hover:bg-white/[0.1] active:brightness-110 ts-focus-ring"
        >
          <motion.span
            className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white/90"
            animate={copied && !reduceMotion ? { scale: [1, 1.1, 1] } : { scale: 1 }}
            transition={
              copied && !reduceMotion
                ? {
                    duration: 0.34,
                    times: [0, 0.4, 1],
                    ease: [
                      [0.25, 0.1, 0.25, 1],
                      [0.34, 1.2, 0.64, 1],
                    ],
                  }
                : { duration: 0 }
            }
            style={{ willChange: "transform" }}
          >
            {copied ? (
              <FaCheck className="h-4 w-4 text-emerald-400" aria-hidden />
            ) : (
              <FaCopy className="h-4 w-4" aria-hidden />
            )}
          </motion.span>
          <span>{copied ? "Link copied" : "Copy link"}</span>
        </motion.button>
      </div>
    </ShortsBottomSheet>
  )
}

export default memo(ShortsShareSheet)
