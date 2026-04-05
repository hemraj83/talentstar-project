"use client"

import { useSidebarContext } from "@/store/sidebar-context"

export { useMounted } from "@/hooks/useMounted"

/** Sidebar width + persistence (see store/sidebar-context). */
export function useSidebarLayout() {
  return useSidebarContext()
}
