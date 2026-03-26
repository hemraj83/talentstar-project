"use client"

import { useEffect } from "react"
import Link from "next/link"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    const payload = {
      message: error.message,
      stack: error.stack,
      route: typeof window !== "undefined" ? window.location.pathname : undefined,
      digest: error.digest,
    }
    console.error("[Error Boundary]", JSON.stringify(payload))
  }, [error])

  return (
    <div className="fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-gradient-to-b from-[#0a0a0b] via-[#0f0a12] to-[#0a0a0b] p-4">
      <div
        className="animate-in w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-8 shadow-2xl backdrop-blur-xl"
        style={{ animationDuration: "0.4s" }}
      >
        <div className="flex flex-col items-center gap-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/10 ring-1 ring-red-500/20">
            <svg
              className="h-7 w-7 text-red-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-white">Something went wrong</h1>
            <p className="text-sm text-white/70">
              We&apos;re working to fix this issue. Please try again.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={reset}
              className="rounded-xl ts-btn-gradient px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 ts-focus-ring"
            >
              Reload page
            </button>
            <Link
              href="/"
              className="rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 ts-focus-ring"
            >
              Go Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
