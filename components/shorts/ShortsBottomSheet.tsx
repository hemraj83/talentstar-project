"use client"

import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { memo, useEffect, useMemo, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import {
  backdropFade,
  backdropImmersive,
  backdropLight,
  sheetSpring,
  sheetSpringImmersive,
  sheetSpringLight,
} from "@/lib/shortsEngagementMotion"

export type ShortsSheetTone = "default" | "immersive" | "light"

type Props = {
  open: boolean
  onClose: () => void
  children: ReactNode
  /** Optional heading below drag handle */
  title?: ReactNode
  /** Tailwind z-index class (must beat Shorts overlays). */
  zClass?: string
  /** Max width of sheet on large screens */
  maxWidthClass?: string
  ariaLabel?: string
  /** `immersive` = comments focus; `light` = faster share */
  tone?: ShortsSheetTone
}

/**
 * Mobile-first bottom sheet: backdrop blur, tap-outside, swipe-down to close.
 * Portals to `document.body` so parent `overflow` / transforms don’t clip it.
 */
function ShortsBottomSheet({
  open,
  onClose,
  children,
  title,
  zClass = "z-[100]",
  maxWidthClass = "max-w-lg sm:max-w-xl",
  ariaLabel = "Sheet",
  tone = "default",
}: Props) {
  const reduceMotion = useReducedMotion()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open || typeof document === "undefined") return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const { sheetTransition, backdropTransition, backdropClass } = useMemo(() => {
    if (reduceMotion) {
      return {
        sheetTransition: { duration: 0.01 },
        backdropTransition: { duration: 0.01 },
        backdropClass: "bg-black/55 backdrop-blur-md",
      }
    }
    if (tone === "immersive") {
      return {
        sheetTransition: sheetSpringImmersive,
        backdropTransition: backdropImmersive,
        backdropClass: "bg-black/72 backdrop-blur-xl",
      }
    }
    if (tone === "light") {
      return {
        sheetTransition: sheetSpringLight,
        backdropTransition: backdropLight,
        backdropClass: "bg-black/40 backdrop-blur-sm",
      }
    }
    return {
      sheetTransition: sheetSpring,
      backdropTransition: backdropFade,
      backdropClass: "bg-black/55 backdrop-blur-md",
    }
  }, [reduceMotion, tone])

  if (!mounted || typeof document === "undefined") return null

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className={`fixed inset-0 ${zClass}`} role="presentation">
          <motion.button
            type="button"
            aria-label="Close"
            className={`absolute inset-0 ${backdropClass}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={backdropTransition}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={typeof ariaLabel === "string" ? ariaLabel : undefined}
            className={`absolute inset-x-0 bottom-0 mx-auto flex max-h-[min(88dvh,920px)] w-full touch-manipulation ${maxWidthClass} flex-col overflow-hidden rounded-t-[1.25rem] border border-white/10 bg-[rgba(22,22,24,0.96)] shadow-[0_-12px_48px_rgba(0,0,0,0.55)] will-change-transform`}
            initial={reduceMotion ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { y: "100%" }}
            transition={sheetTransition}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0, bottom: tone === "light" ? 0.18 : 0.22 }}
            onDragEnd={(_, info) => {
              const thresh = tone === "light" ? 64 : 72
              const vel = tone === "light" ? 380 : 420
              if (info.offset.y > thresh || info.velocity.y > vel) onClose()
            }}
          >
            <div className="flex shrink-0 flex-col pt-2">
              <div
                className="mx-auto mb-2 h-1 w-10 shrink-0 rounded-full bg-white/30"
                aria-hidden
              />
              {title ? (
                <div className="border-b border-white/[0.06] px-4 pb-3 pt-0.5">{title}</div>
              ) : null}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {children}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}

export default memo(ShortsBottomSheet)
