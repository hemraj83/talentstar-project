"use client"

import PageTransition from "@/components/app-shell/PageTransition"

export default function MainContent({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-w-0 flex-1 scroll-smooth">
      <div className="ts-page-shell ts-reveal-section">
        <PageTransition>{children}</PageTransition>
      </div>
    </main>
  )
}
