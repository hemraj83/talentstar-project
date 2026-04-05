/**
 * UX hardening helpers: dev-only logging, safe DOM scroll, resilient media play().
 * No-ops in production for console noise (warnings still use console.warn in dev only).
 */

const IS_DEV = process.env.NODE_ENV === "development"

export function devLog(...args: unknown[]) {
  if (IS_DEV) console.log("[TalentStar]", ...args)
}

export function devWarn(...args: unknown[]) {
  if (IS_DEV) console.warn("[TalentStar]", ...args)
}

const DEFAULT_SCROLL_OPTS: ScrollIntoViewOptions = {
  behavior: "smooth",
  block: "start",
}

/**
 * Scroll element into view inside `requestAnimationFrame`.
 * If the node is not connected, logs a dev warning and optionally retries (e.g. after layout).
 */
export function safeScrollIntoView(
  node: Element | null | undefined,
  options: ScrollIntoViewOptions = DEFAULT_SCROLL_OPTS,
  retry?: { maxRetries: number; delayMs: number },
): void {
  const run = (retriesLeft: number) => {
    if (!node) {
      devWarn("[ts-scroll] scrollIntoView: node missing")
      return
    }
    if (!node.isConnected) {
      devWarn("[ts-scroll] scrollIntoView: node not connected", { retriesLeft })
      if (retriesLeft > 0 && retry) {
        window.setTimeout(() => run(retriesLeft - 1), retry.delayMs)
      }
      return
    }
    requestAnimationFrame(() => {
      try {
        node.scrollIntoView(options)
      } catch (e) {
        devWarn("[ts-scroll] scrollIntoView threw", e)
      }
    })
  }
  run(retry?.maxRetries ?? 0)
}

/** Smooth scroll a scrollable container to the bottom (chat, logs). */
export function safeScrollContainerToBottom(
  el: HTMLElement | null | undefined,
  retry?: { maxRetries: number; delayMs: number },
): void {
  const run = (retriesLeft: number) => {
    if (!el) {
      devWarn("[ts-scroll] scrollToBottom: element missing")
      return
    }
    if (!el.isConnected) {
      devWarn("[ts-scroll] scrollToBottom: element not connected", { retriesLeft })
      if (retriesLeft > 0 && retry) {
        window.setTimeout(() => run(retriesLeft - 1), retry.delayMs)
      }
      return
    }
    requestAnimationFrame(() => {
      try {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" })
      } catch {
        try {
          el.scrollTop = el.scrollHeight
        } catch (e) {
          devWarn("[ts-scroll] scrollToBottom failed", e)
        }
      }
    })
  }
  run(retry?.maxRetries ?? 0)
}

/** True when `document.body` can receive a React portal (connected to the document). */
export function isBodyPortalReady(): boolean {
  if (typeof document === "undefined") return false
  const b = document.body
  if (!b?.isConnected) {
    devWarn("[ts-dom] document.body not connected; portal skipped")
    return false
  }
  return true
}

/**
 * `HTMLMediaElement.play()` with promise handling + optional muted autoplay fallback
 * (browser policy). Returns whether playback started.
 */
export async function safePlayMedia(
  el: HTMLMediaElement | null | undefined,
  opts?: {
    /** Default true: if play() rejects, try again muted (autoplay policy). */
    mutedFallback?: boolean
    /** Label for dev logs */
    context?: string
  },
): Promise<boolean> {
  const ctx = opts?.context ?? "media"
  const allowMuted = opts?.mutedFallback !== false

  if (!el) {
    devWarn(`[ts-video:${ctx}] play skipped — no element`)
    return false
  }
  if (!el.isConnected) {
    devWarn(`[ts-video:${ctx}] play skipped — element not connected`)
    return false
  }

  try {
    await el.play()
    return true
  } catch (err) {
    devWarn(`[ts-video:${ctx}] play() rejected`, err)
    if (!allowMuted) return false

    const wasMuted = el.muted
    el.muted = true
    try {
      await el.play()
      devLog(`[ts-video:${ctx}] playback started with muted fallback`)
      return true
    } catch (err2) {
      devWarn(`[ts-video:${ctx}] muted fallback failed`, err2)
      el.muted = wasMuted
      return false
    }
  }
}

/** Fire-and-forget play; use when you don't need the boolean result. */
export function safePlayMediaVoid(
  el: HTMLMediaElement | null | undefined,
  opts?: Parameters<typeof safePlayMedia>[1],
): void {
  void safePlayMedia(el, opts)
}

/** Vertical short-feed scroll: respect reduced motion; optional instant (e.g. wheel). */
export function scrollBehaviorForFeed(opts?: { instant?: boolean }): ScrollBehavior {
  if (opts?.instant) return "auto"
  if (typeof window === "undefined") return "auto"
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
}
