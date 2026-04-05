"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import { useRouter } from "next/navigation"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import { isFirebaseClientConfigured } from "@/lib/firebase/client"

export type AuthUser = {
  userId: string
  role: string
  provider: string
  email: string | null
  name: string | null
  picture: string | null
}

type AuthContextValue = {
  user: AuthUser | null
  /** True until the initial session bootstrap + /api/auth/me round-trip finishes. */
  isLoading: boolean
  /** @deprecated Use `isLoading` */
  loading: boolean
  firebaseUi: boolean
  refreshMe: () => Promise<void>
  signOutAll: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function parseMeJson(data: unknown): AuthUser | null {
  if (!data || typeof data !== "object") return null
  const o = data as Record<string, unknown>
  if (o.success !== true) return null
  const userId = typeof o.userId === "string" ? o.userId : null
  const role = typeof o.role === "string" ? o.role : "user"
  if (!userId) return null
  return {
    userId,
    role,
    provider: typeof o.provider === "string" ? o.provider : "anonymous",
    email: typeof o.email === "string" ? o.email : null,
    name: typeof o.name === "string" ? o.name : null,
    picture: typeof o.picture === "string" ? o.picture : null,
  }
}

async function postJson(url: string, body: unknown) {
  return fetch(url, {
    method: "POST",
    credentials: CREDENTIALS_INCLUDE,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

/**
 * Session bootstrap: `isLoading` stays true until the first `/api/auth/me` (and related) work finishes,
 * matching server render and the first client paint so consumers can use one skeleton tree without swapping markup at hydration.
 */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const firebaseUi = isFirebaseClientConfigured()

  const refreshMe = useCallback(async () => {
    let res = await fetch("/api/auth/me", { credentials: CREDENTIALS_INCLUDE })
    if (res.ok) {
      const u = parseMeJson(await res.json())
      setUser(u)
      return
    }
    const refOk = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: CREDENTIALS_INCLUDE,
    }).then((r) => r.ok)
    if (refOk) {
      res = await fetch("/api/auth/me", { credentials: CREDENTIALS_INCLUDE })
      if (res.ok) {
        const u = parseMeJson(await res.json())
        setUser(u)
        return
      }
    }
    if (firebaseUi) {
      try {
        const { getClientAuth } = await import("@/lib/firebase/client")
        const fa = getClientAuth()
        const cur = fa.currentUser
        if (cur) {
          const idToken = await cur.getIdToken(true)
          const ex = await postJson("/api/auth/firebase/session", { idToken })
          if (ex.ok) {
            res = await fetch("/api/auth/me", { credentials: CREDENTIALS_INCLUDE })
            if (res.ok) {
              const u = parseMeJson(await res.json())
              setUser(u)
              return
            }
          }
        }
      } catch {
        /* Firebase not ready */
      }
      const anon = await postJson("/api/auth/session", {})
      if (anon.ok) {
        res = await fetch("/api/auth/me", { credentials: CREDENTIALS_INCLUDE })
        if (res.ok) {
          const u = parseMeJson(await res.json())
          setUser(u)
          return
        }
      }
      setUser(null)
      return
    }
    const boot = await postJson("/api/auth/session", {})
    if (boot.ok) {
      res = await fetch("/api/auth/me", { credentials: CREDENTIALS_INCLUDE })
      if (res.ok) {
        const u = parseMeJson(await res.json())
        setUser(u)
        return
      }
    }
    setUser(null)
  }, [firebaseUi])

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    void (async () => {
      try {
        await refreshMe()
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [refreshMe])

  const signOutAll = useCallback(async () => {
    try {
      if (firebaseUi) {
        const { getClientAuth, getFirebaseApp } = await import("@/lib/firebase/client")
        getFirebaseApp()
        await getClientAuth().signOut()
      }
    } catch {
      /* ignore */
    }
    await fetch("/api/auth/session", { method: "DELETE", credentials: CREDENTIALS_INCLUDE })
    setUser(null)
    router.refresh()
  }, [firebaseUi, router])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      loading: isLoading,
      firebaseUi,
      refreshMe,
      signOutAll,
    }),
    [user, isLoading, firebaseUi, refreshMe, signOutAll],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}

export function useAuthOptional() {
  return useContext(AuthContext)
}
