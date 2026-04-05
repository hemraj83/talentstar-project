"use client"

import { ThemeProvider as NextThemesProvider } from "next-themes"

/**
 * Theme is controlled by the `dark` class on `<html>` (next-themes).
 * Color tokens live in `globals.css` — `:root` (light) and `html.dark` (dark).
 */
export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      storageKey="talentstar-theme"
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  )
}
