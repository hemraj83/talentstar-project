import { Suspense } from "react"
import AppShell from "@/components/app-shell/AppShell"

/**
 * Main app segment — full advanced UI layout:
 * AppShell → Header + DashboardShell (Sidebar + MainContent + MobileNav).
 * Global CSS and `<html>` / `<body>` live in `app/layout.tsx` only.
 */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ts-ambient min-h-screen">
      <Suspense
        fallback={
          <div className="min-h-[40vh] rounded-2xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
        }
      >
        <AppShell>{children}</AppShell>
      </Suspense>
    </div>
  )
}
