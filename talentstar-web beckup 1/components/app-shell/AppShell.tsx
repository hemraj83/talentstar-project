"use client"

import { SidebarProvider } from "@/store/sidebar-context"
import { StartPanelProvider } from "@/components/layout/start-panel-context"
import Header from "@/components/layout/Header"
import DashboardShell from "@/components/layout/DashboardShell"
import StartPanelGate from "@/components/layout/StartPanelGate"

/**
 * Application chrome (full advanced layout):
 * - SidebarProvider: collapse state + persistence for the left rail (navigation only)
 * - StartPanelProvider + StartPanelGate: hamburger opens power-actions sheet (not sidebar toggle)
 * - Header: sticky top bar (hamburger + Logo, SmartSearch, actions, profile)
 * - DashboardShell: Sidebar | MainContent + MobileNav
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <StartPanelProvider>
        <div className="min-h-screen">
          <Header />
          <DashboardShell>{children}</DashboardShell>
          <StartPanelGate />
        </div>
      </StartPanelProvider>
    </SidebarProvider>
  )
}
