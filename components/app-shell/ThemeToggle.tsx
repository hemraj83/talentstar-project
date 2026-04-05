"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { FaMoon, FaSun } from "react-icons/fa"

/** Only this control subscribes to theme — minimal React re-renders elsewhere. */
export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <span
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ts-radius)] border border-[var(--ts-border-header)] bg-[var(--ts-surface-muted)] opacity-0"
        aria-hidden
      />
    )
  }

  const isDark = resolvedTheme === "dark"

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ts-radius)] border border-[var(--ts-border-header)] bg-[var(--ts-surface-muted)] text-[var(--ts-text)] ring-1 ring-[var(--ts-border-muted)] ts-focus-ring ts-pressable"
      title={isDark ? "Light mode" : "Dark mode"}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      {isDark ? <FaSun className="h-[18px] w-[18px]" aria-hidden /> : <FaMoon className="h-[18px] w-[18px]" aria-hidden />}
    </button>
  )
}
