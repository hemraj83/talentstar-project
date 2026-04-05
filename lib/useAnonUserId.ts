"use client"

import { useAuthOptional } from "@/components/providers/AuthProvider"

/**
 * Current signed-in subject from server session (JWT in httpOnly cookies).
 * With Firebase configured, this is the Firebase uid after sign-in; otherwise anonymous `u_*` in dev.
 */
export default function useAnonUserId() {
  const auth = useAuthOptional()
  return auth?.user?.userId ?? null
}
