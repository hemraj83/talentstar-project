"use client"

import { useEffect, useState } from "react"

/**
 * False on the server and the first client render; true after mount.
 * Use to defer browser-only UI (localStorage, layout, auth visuals) so SSR HTML matches hydration.
 */
export function useMounted() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])
  return mounted
}
