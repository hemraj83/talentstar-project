"use client"

import Link from "next/link"
import { FaCog, FaSignInAlt, FaSignOutAlt, FaUser } from "react-icons/fa"
import { useMounted } from "@/hooks/useMounted"
import { useAuthOptional } from "@/components/providers/AuthProvider"
import { isFirebaseClientConfigured } from "@/lib/firebase/client"

export default function ProfileMenu({ onClose }: { onClose: () => void }) {
  const mounted = useMounted()
  const auth = useAuthOptional()
  const user = auth?.user
  const isLoading = auth?.isLoading ?? true
  const firebaseUi = isFirebaseClientConfigured()
  const busy = !mounted || isLoading
  const showSignIn = firebaseUi && !busy && !user
  const showSignOut = !busy && Boolean(user)

  const signOut = () => {
    void auth?.signOutAll()
    onClose()
  }

  const initials = (user?.name ?? user?.email ?? "TS").slice(0, 2).toUpperCase()
  const titleLine = user?.name ?? user?.email ?? "Account"
  const subtitleLine = !user
    ? firebaseUi
      ? "Not signed in"
      : "Session"
    : (user.email ?? (user.provider === "anonymous" ? "Anonymous session" : "Signed in"))

  return (
    <div
      className="w-64 rounded-xl border border-white/10 bg-[var(--ts-bg-2)]/98 p-2 shadow-2xl backdrop-blur-xl"
      aria-busy={busy}
      aria-label="Account menu"
    >
      <div className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2.5">
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-1 ring-white/15">
          {!busy && user?.picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.picture}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : null}
          <div
            className={
              !busy && user?.picture
                ? "sr-only flex h-full w-full items-center justify-center text-sm font-bold text-white"
                : "flex h-full w-full items-center justify-center bg-white/[0.08] text-sm font-bold text-white ts-profile-avatar-bg"
            }
          >
            {busy ? (
              <span className="h-6 w-6 rounded-full bg-white/20 animate-pulse" aria-hidden />
            ) : !user?.picture ? (
              initials
            ) : (
              <span aria-hidden>.</span>
            )}
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="min-h-5">
            {busy ? (
              <div className="h-4 w-[70%] max-w-[140px] rounded bg-white/15 animate-pulse" aria-hidden />
            ) : (
              <div className="truncate text-sm font-semibold text-white">{titleLine}</div>
            )}
          </div>
          <div className="min-h-4">
            {busy ? (
              <div className="h-3 w-[55%] max-w-[100px] rounded bg-white/10 animate-pulse" aria-hidden />
            ) : (
              <div className="truncate text-[11px] text-white/45">{subtitleLine}</div>
            )}
          </div>
        </div>
      </div>
      <nav className="mt-2 flex flex-col gap-0.5" aria-label="Account actions">
        <div className="min-h-9 shrink-0" aria-hidden={!showSignIn}>
          <Link
            href="/login"
            tabIndex={showSignIn ? 0 : -1}
            className={
              showSignIn
                ? "flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-violet-200 transition hover:bg-violet-500/15"
                : "pointer-events-none invisible flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-violet-200"
            }
            onClick={showSignIn ? onClose : undefined}
          >
            <FaSignInAlt className="h-3.5 w-3.5 text-white/50 shrink-0" aria-hidden />
            Sign in
          </Link>
        </div>
        <div className="min-h-9 shrink-0">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/85 transition hover:bg-white/10"
            onClick={onClose}
          >
            <FaUser className="h-3.5 w-3.5 text-white/50 shrink-0" aria-hidden />
            Dashboard
          </Link>
        </div>
        <div className="min-h-9 shrink-0">
          <Link
            href="/settings"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/85 transition hover:bg-white/10"
            onClick={onClose}
          >
            <FaCog className="h-3.5 w-3.5 text-white/50 shrink-0" aria-hidden />
            Settings
          </Link>
        </div>
        <div className="min-h-9 shrink-0" aria-hidden={!showSignOut}>
          <button
            type="button"
            tabIndex={showSignOut ? 0 : -1}
            className={
              showSignOut
                ? "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-white/85 transition hover:bg-white/10"
                : "pointer-events-none invisible flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-white/85"
            }
            onClick={showSignOut ? signOut : undefined}
          >
            <FaSignOutAlt className="h-3.5 w-3.5 text-white/50 shrink-0" aria-hidden />
            Sign out
          </button>
        </div>
      </nav>
    </div>
  )
}
