"use client"

import { useCallback, useEffect, useState } from "react"
import type { ContextualHelpKey } from "@/lib/userOnboardingStore"
import { refreshAuthSession, CREDENTIALS_INCLUDE } from "@/lib/sessionClient"

export function useContextualHelpState(userId: string | null, key: ContextualHelpKey) {
  const [seen, setSeen] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!userId) {
      setLoaded(false)
      setSeen(true)
      return
    }
    let cancelled = false
    void (async () => {
      let r = await fetch("/api/user/onboarding", { credentials: CREDENTIALS_INCLUDE })
      if (r.status === 401) {
        await refreshAuthSession()
        r = await fetch("/api/user/onboarding", { credentials: CREDENTIALS_INCLUDE })
      }
      if (cancelled) return
      try {
        const d = (await r.json()) as {
          contextualHelpSeen?: Partial<Record<ContextualHelpKey, boolean>>
        }
        setSeen(Boolean(d?.contextualHelpSeen?.[key]))
        setLoaded(true)
      } catch {
        setSeen(true)
        setLoaded(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, key])

  const markSeen = useCallback(() => {
    if (!userId) return
    setSeen(true)
    void (async () => {
      let r = await fetch("/api/user/onboarding", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contextualHelpSeen: { [key]: true },
        }),
      })
      if (r.status === 401) {
        await refreshAuthSession()
        await fetch("/api/user/onboarding", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contextualHelpSeen: { [key]: true },
          }),
        })
      }
    })()
  }, [userId, key])

  return { seen, loaded, markSeen }
}
