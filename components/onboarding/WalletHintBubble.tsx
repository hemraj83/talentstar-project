"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { isBodyPortalReady } from "@/lib/uxSafe"

type Props = {
  visible: boolean
  message: string
  gotItLabel: string
  onDismiss: () => void
  /** Auto-hide after ms (0 = disabled). */
  autoHideMs?: number
  /** When set, render in a portal with fixed coords so nothing in the header tree can clip the bubble. */
  anchorRef?: React.RefObject<HTMLElement | null>
}

function BubblePanel({
  rootRef,
  message,
  gotItLabel,
  onDismiss,
}: {
  rootRef: React.RefObject<HTMLDivElement | null>
  message: string
  gotItLabel: string
  onDismiss: () => void
}) {
  return (
    <div ref={rootRef} role="tooltip" className="w-[min(18rem,calc(100vw-2rem))] opacity-95">
      <div className="rounded-xl border border-white/15 bg-[#111] px-3 py-2.5 text-center shadow-2xl">
        <p className="text-xs leading-snug text-white/90">{message}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="mt-2 text-[11px] font-semibold text-[var(--ts-primary)] transition hover:text-[var(--ts-primary-2)] ts-focus-ring"
        >
          {gotItLabel}
        </button>
      </div>
    </div>
  )
}

export default function WalletHintBubble({
  visible,
  message,
  gotItLabel,
  onDismiss,
  autoHideMs = 12_000,
  anchorRef,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!visible || !anchorRef?.current) {
      setAnchorRect(null)
      return
    }
    const el = anchorRef.current
    const update = () => setAnchorRect(el.getBoundingClientRect())
    update()
    const raf = window.requestAnimationFrame(() => update())
    window.addEventListener("scroll", update, true)
    window.addEventListener("resize", update)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener("scroll", update, true)
      window.removeEventListener("resize", update)
    }
  }, [visible, anchorRef])

  useEffect(() => {
    if (!visible) return
    const onDocDown = (e: MouseEvent) => {
      const el = rootRef.current
      if (!el || el.contains(e.target as Node)) return
      onDismiss()
    }
    document.addEventListener("mousedown", onDocDown)
    return () => document.removeEventListener("mousedown", onDocDown)
  }, [visible, onDismiss])

  useEffect(() => {
    if (!visible || !autoHideMs) return
    const t = window.setTimeout(() => onDismiss(), autoHideMs)
    return () => window.clearTimeout(t)
  }, [visible, autoHideMs, onDismiss])

  if (!visible) return null

  if (mounted && anchorRef?.current && anchorRect && isBodyPortalReady()) {
    const left = anchorRect.left + anchorRect.width / 2
    const top = anchorRect.bottom + 8
    return createPortal(
      <div
        className="pointer-events-none fixed z-[10000]"
        style={{ left, top, transform: "translateX(-50%)" }}
      >
        <div className="pointer-events-auto">
          <BubblePanel rootRef={rootRef} message={message} gotItLabel={gotItLabel} onDismiss={onDismiss} />
        </div>
      </div>,
      document.body,
    )
  }

  return (
    <div className="absolute left-1/2 top-full z-[10000] mt-2 -translate-x-1/2">
      <BubblePanel rootRef={rootRef} message={message} gotItLabel={gotItLabel} onDismiss={onDismiss} />
    </div>
  )
}
