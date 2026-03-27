"use client"

import { useEffect, useState, useCallback } from "react"
import useAnonUserId from "./useAnonUserId"
import {
  bootstrapAuthSession,
  refreshAuthSession,
  CREDENTIALS_INCLUDE,
} from "@/lib/sessionClient"

export function useWalletBalance() {
  const userId = useAnonUserId()
  const [balance, setBalance] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    try {
      await bootstrapAuthSession(userId)
      let res = await fetch("/api/wallet", { credentials: CREDENTIALS_INCLUDE })
      if (res.status === 401) {
        await refreshAuthSession()
        res = await fetch("/api/wallet", { credentials: CREDENTIALS_INCLUDE })
      }
      if (!res.ok) return
      const data = (await res.json()) as { balance: number }
      setBalance(typeof data.balance === "number" ? data.balance : 0)
    } catch {
      setBalance(0)
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) {
      setBalance(null)
      return
    }
    void refresh()
  }, [userId, refresh])

  return { balance, loading, refresh }
}
