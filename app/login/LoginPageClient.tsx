"use client"

import dynamic from "next/dynamic"

const LoginForm = dynamic(() => import("./LoginForm"), {
  ssr: false,
  loading: () => (
    <div className="w-full max-w-[400px] rounded-2xl border border-white/10 bg-[var(--ts-bg-2)]/95 p-8 text-center text-sm text-white/45">
      Loading…
    </div>
  ),
})

/** Client shell so `dynamic(..., { ssr: false })` is allowed (not in a Server Component). */
export default function LoginPageClient() {
  return <LoginForm />
}
