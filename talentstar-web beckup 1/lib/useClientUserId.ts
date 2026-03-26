"use client"

import { useEffect, useState } from "react"
import { createClientId } from "@/lib/clientId"

const KEY = "talentstar_user_id"

function makeId() {
  return createClientId("u")
}

/**
 * Anonymous user id read only in useEffect (never during SSR render).
 * `ready` becomes true only after the client has resolved storage — use for hydration-safe UI.
 */
export function useClientUserId() {
  const [ready, setReady] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    try {
      const existing = window.localStorage.getItem(KEY)
      if (existing) {
        if (!cancelled) setUserId(existing)
      } else {
        const created = makeId()
        window.localStorage.setItem(KEY, created)
        if (!cancelled) setUserId(created)
      }
    } catch {
      if (!cancelled) setUserId(makeId())
    }
    if (!cancelled) setReady(true)
    return () => {
      cancelled = true
    }
  }, [])

  return { userId, ready }
}
