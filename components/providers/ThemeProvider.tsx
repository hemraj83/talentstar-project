"use client"

/**
 * Visual theme is driven by `globals.css` (:root variables). We do not toggle `html` classes,
 * so SSR and the first client render stay identical without suppressHydrationWarning.
 * (If you add light/dark later, use a mounted gate or cookie-backed class on `<html>` in root layout.)
 */
export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
