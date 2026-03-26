"use client"

import { useEffect, useState } from "react"
import { createClientId } from "@/lib/clientId"

const KEY = "talentstar_user_id"

function makeId() {
  return createClientId("u")
}

export default function useAnonUserId() {
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    try {
      const existing = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null
      if (existing) {
        setUserId(existing)
        return
      }
      const created = makeId()
      window.localStorage.setItem(KEY, created)
      setUserId(created)
    } catch {
      // If storage is unavailable, just fall back to a random id for this session.
      setUserId(makeId())
    }
  }, [])

  return userId
}

