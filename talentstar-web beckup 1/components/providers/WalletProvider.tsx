"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"
import useAnonUserId from "@/lib/useAnonUserId"
import type { WalletBalances } from "@/lib/walletBalances"
import {
  bootstrapAuthSession,
  refreshAuthSession,
  CREDENTIALS_INCLUDE,
} from "@/lib/sessionClient"

type WalletContextValue = {
  /** Spendable main balance (tips, unlocks, purchases). */
  balance: number | null
  /** All pools when loaded from API; null if unknown. */
  balances: WalletBalances | null
  loading: boolean
  refresh: () => Promise<void>
  /** Optimistic deduct – call before API, revert on failure */
  optimisticDeduct: (amount: number) => void
  /** Revert optimistic deduct on API failure */
  revertDeduct: (amount: number) => void
}

const WalletContext = createContext<WalletContextValue | null>(null)

const REFRESH_INTERVAL_MS = 10_000

async function fetchWalletJson(): Promise<{
  balance: number
  balances?: WalletBalances | null
} | null> {
  let res = await fetch("/api/wallet", { credentials: CREDENTIALS_INCLUDE })
  if (res.status === 401) {
    const ok = await refreshAuthSession()
    if (!ok) return null
    res = await fetch("/api/wallet", { credentials: CREDENTIALS_INCLUDE })
  }
  if (!res.ok) return null
  return (await res.json()) as {
    balance: number
    balances?: WalletBalances | null
  }
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const userId = useAnonUserId()
  const [balance, setBalance] = useState<number | null>(null)
  const [balances, setBalances] = useState<WalletBalances | null>(null)
  const [loading, setLoading] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const bootstrappedRef = useRef<string | null>(null)

  const refresh = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    try {
      if (bootstrappedRef.current !== userId) {
        const ok = await bootstrapAuthSession(userId)
        if (ok) bootstrappedRef.current = userId
      }
      const data = await fetchWalletJson()
      if (!data) return
      setBalance(typeof data.balance === "number" ? data.balance : 0)
      if (data.balances && typeof data.balances === "object") {
        setBalances(data.balances)
      } else {
        setBalances(null)
      }
    } catch {
      setBalance(0)
      setBalances(null)
    } finally {
      setLoading(false)
    }
  }, [userId])

  const optimisticDeduct = useCallback((amount: number) => {
    setBalance((prev) =>
      prev !== null && prev >= amount ? prev - amount : prev,
    )
  }, [])

  const revertDeduct = useCallback((amount: number) => {
    setBalance((prev) => (prev !== null ? prev + amount : prev))
  }, [])

  useEffect(() => {
    if (!userId) {
      setBalance(null)
      setBalances(null)
      bootstrappedRef.current = null
      return
    }
    void refresh()
  }, [userId, refresh])

  useEffect(() => {
    if (!userId) return
    intervalRef.current = setInterval(refresh, REFRESH_INTERVAL_MS)
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [userId, refresh])

  const value: WalletContextValue = {
    balance,
    balances,
    loading,
    refresh,
    optimisticDeduct,
    revertDeduct,
  }

  return (
    <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
  )
}

export function useWallet() {
  const ctx = useContext(WalletContext)
  if (!ctx) {
    throw new Error("useWallet must be used within WalletProvider")
  }
  return ctx
}

export function useWalletOptional() {
  return useContext(WalletContext)
}
