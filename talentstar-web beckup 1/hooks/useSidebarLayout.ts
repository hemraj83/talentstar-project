"use client"

import { useSidebarContext } from "@/store/sidebar-context"

/** Sidebar width + persistence (see store/sidebar-context). */
export function useSidebarLayout() {
  return useSidebarContext()
}
