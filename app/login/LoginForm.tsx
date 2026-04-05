"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useCallback, useEffect, useState } from "react"
import { useAuth } from "@/components/providers/AuthProvider"
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import { loginUser, signupUser } from "@/lib/firebase/authUsers"

/**
 * Reads `?next=` only after mount so the first paint does not depend on search params
 * (avoids SSR/hydration mismatches when the URL query differs between server and client).
 */
function LoginFormInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  /** Stable default; synced from URL in useEffect. */
  const [nextPath, setNextPath] = useState("/")
  const { refreshMe } = useAuth()

  useEffect(() => {
    const q = searchParams.get("next")
    setNextPath(q?.startsWith("/") ? q : "/")
  }, [searchParams])

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [username, setUsername] = useState("")
  const [name, setName] = useState("")
  const [referralCode, setReferralCode] = useState("")
  const [isSignup, setIsSignup] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [userPreview, setUserPreview] = useState<{
    name: string | null
    email: string | null
    coins: number | null
  } | null>(null)

  const exchangeFirebaseSession = useCallback(async () => {
    const auth = getClientAuth()
    const u = auth.currentUser
    if (!u) throw new Error("No Firebase user")
    const idToken = await u.getIdToken(true)
    const res = await fetch("/api/auth/firebase/session", {
      method: "POST",
      credentials: CREDENTIALS_INCLUDE,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    })
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) {
      throw new Error(body.error ?? "Could not create session")
    }
    await refreshMe()
  }, [refreshMe])

  const ensureUserDoc = useCallback(async () => {
    const user = getClientAuth().currentUser
    if (!user) throw new Error("No Firebase user")
    const token = await user.getIdToken()
    await fetch("/api/user/create", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
  }, [])

  const fetchUserMe = useCallback(async () => {
    const user = getClientAuth().currentUser
    if (!user) throw new Error("No Firebase user")
    const token = await user.getIdToken()
    const res = await fetch("/api/user/me", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
    const data = (await res.json().catch(() => null)) as
      | { success: true; user: { coins?: number; name?: string; email?: string } | null }
      | { success: false; error?: string }
      | null
    if (data && "success" in data && data.success && data.user) {
      setUserPreview({
        name: typeof data.user.name === "string" ? data.user.name : null,
        email: typeof data.user.email === "string" ? data.user.email : null,
        coins: typeof data.user.coins === "number" ? data.user.coins : 0,
      })
    }
  }, [])

  useEffect(() => {
    // If user is already signed in (e.g. back nav), show their profile quickly.
    const u = getClientAuth().currentUser
    if (!u) return
    void fetchUserMe().catch(() => {})
  }, [fetchUserMe])

  const handleAuth = useCallback(async () => {
    if (!isFirebaseClientConfigured()) return

    const addr = email.trim()
    const pwd = password
    const uname = username.trim()
    const fullName = name.trim()

    if (!addr) throw new Error("Email is required")
    if (pwd.length < 6) throw new Error("Password must be at least 6 characters")
    if (isSignup) {
      if (!uname) throw new Error("Username is required")
      if (!fullName) throw new Error("Full name is required")
    }

    setError(null)
    setBusy(true)
    try {
      if (isSignup) {
        await signupUser(addr, pwd, uname, fullName, referralCode.trim())
      } else {
        await loginUser(addr, pwd)
      }
      await ensureUserDoc()
      await exchangeFirebaseSession()
      await fetchUserMe()
      router.push(nextPath)
      router.refresh()
    } catch (err) {
      console.error("[LoginForm] auth failed", err)
      setError(err instanceof Error ? err.message : "Authentication failed")
    } finally {
      setBusy(false)
    }
  }, [
    email,
    password,
    username,
    name,
    referralCode,
    isSignup,
    ensureUserDoc,
    exchangeFirebaseSession,
    fetchUserMe,
    nextPath,
    router,
  ])

  const firebaseReady = isFirebaseClientConfigured()

  return (
    <div className="w-full max-w-[400px] rounded-2xl border border-white/10 bg-[var(--ts-bg-2)]/95 p-8 shadow-xl backdrop-blur-xl">
      <h1 className="text-center text-2xl font-semibold tracking-tight text-white">Welcome</h1>
      <p className="mt-1 text-center text-sm text-white/50">Sign in or create an account</p>

      {!firebaseReady ? (
        <p className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100/90">
          Set <code className="rounded bg-black/30 px-1">NEXT_PUBLIC_FIREBASE_*</code> in{" "}
          <code className="rounded bg-black/30 px-1">.env.local</code> to enable email &amp; password
          sign-in.
        </p>
      ) : null}

      {error ? (
        <p className="mt-4 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}

      {userPreview ? (
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate font-semibold text-white">
                {userPreview.name ?? "User"}
              </div>
              <div className="truncate text-xs text-white/50">{userPreview.email ?? "—"}</div>
            </div>
            <div className="shrink-0 rounded-lg bg-black/20 px-3 py-1 text-xs font-semibold text-[var(--ts-accent)]">
              {typeof userPreview.coins === "number" ? `${userPreview.coins} coins` : "—"}
            </div>
          </div>
        </div>
      ) : null}

      <form
        className="mt-2 space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void handleAuth()
        }}
      >
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-white/55">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/25"
            placeholder="you@example.com"
            required
          />
        </div>
        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-white/55">
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/25"
            placeholder="••••••••"
            required
            minLength={6}
          />
        </div>

        {isSignup ? (
          <>
            <div>
              <label
                htmlFor="signup-username"
                className="mb-1.5 block text-xs font-medium text-white/55"
              >
                Username
              </label>
              <input
                id="signup-username"
                name="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/25"
                placeholder="yourname"
                required
              />
            </div>
            <div>
              <label
                htmlFor="signup-name"
                className="mb-1.5 block text-xs font-medium text-white/55"
              >
                Full name
              </label>
              <input
                id="signup-name"
                name="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/25"
                placeholder="Full name"
                required
              />
            </div>
            <div>
              <label
                htmlFor="signup-referral"
                className="mb-1.5 block text-xs font-medium text-white/55"
              >
                Referral Code (optional)
              </label>
              <input
                id="signup-referral"
                name="referralCode"
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-violet-500/50 focus:ring-2 focus:ring-violet-500/25"
                placeholder="ABC1234"
              />
            </div>
          </>
        ) : null}

        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <button
            type="submit"
            disabled={!firebaseReady || busy}
            className="flex-1 rounded-xl bg-violet-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition hover:bg-violet-500 disabled:opacity-40"
          >
            {busy ? "Please wait…" : isSignup ? "Sign Up" : "Login"}
          </button>
          <button
            type="button"
            disabled={!firebaseReady || busy}
            className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-40"
            onClick={() => setIsSignup((v) => !v)}
          >
            {isSignup ? "Already have account? Login" : "Create account"}
          </button>
        </div>
      </form>

      <p className="mt-8 text-center text-sm text-white/45">
        <Link href="/" className="text-violet-300 hover:underline">
          ← Back to home
        </Link>
      </p>
    </div>
  )
}

const loginFormFallback = (
  <div className="w-full max-w-[400px] rounded-2xl border border-white/10 bg-[var(--ts-bg-2)]/95 p-8 text-center text-sm text-white/45">
    Loading…
  </div>
)

export default function LoginForm() {
  return (
    <Suspense fallback={loginFormFallback}>
      <LoginFormInner />
    </Suspense>
  )
}
