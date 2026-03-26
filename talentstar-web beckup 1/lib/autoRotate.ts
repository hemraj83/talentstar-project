"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

/** Default Explore card rotation (~4s; tiles often use 3000–5000ms). */
export const FEATURED_ROTATE_MS_DEFAULT = 4000

const DEFAULT_MS = FEATURED_ROTATE_MS_DEFAULT

export type AutoRotateOptions = {
  intervalMs?: number
  /** When true, timer pauses (e.g. hover). */
  paused?: boolean
}

/**
 * Cycles through items on a fixed interval; loops; resets index when `items` length changes.
 * Pause on hover by passing `paused: true` from the parent.
 */
export function useAutoRotate<T>(items: T[], opts?: AutoRotateOptions) {
  const intervalMs = opts?.intervalMs ?? DEFAULT_MS
  const paused = opts?.paused ?? false
  const len = items.length
  const [index, setIndex] = useState(0)

  const safeIndex = len === 0 ? 0 : index % len

  useEffect(() => {
    setIndex(0)
  }, [len])

  useEffect(() => {
    if (len <= 1 || paused) return
    const id = window.setInterval(() => {
      setIndex((i) => (len <= 0 ? 0 : (i + 1) % len))
    }, intervalMs)
    return () => window.clearInterval(id)
  }, [len, intervalMs, paused])

  const current = useMemo(() => (len === 0 ? undefined : items[safeIndex]), [items, len, safeIndex])

  const go = useCallback(
    (delta: number) => {
      if (len <= 0) return
      setIndex((i) => (i + delta + len * 10) % len)
    },
    [len],
  )

  const jump = useCallback(
    (i: number) => {
      if (len <= 0) return
      setIndex(((i % len) + len) % len)
    },
    [len],
  )

  return {
    current,
    index: safeIndex,
    total: len,
    next: () => go(1),
    prev: () => go(-1),
    jump,
  }
}
