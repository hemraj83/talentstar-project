"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

const STORAGE_KEY = "talentstar-sidebar-collapsed"
const MOBILE_BREAKPOINT = 768

type SidebarContextValue = {
  effectiveCollapsed: boolean
  setCollapsed: (v: boolean) => void
  toggle: () => void
  preferencesReady: boolean
  /** After prefs applied: false until next frames — width changes use duration 0 to avoid layout shift. */
  widthTransitionEnabled: boolean
}

const SidebarContext = createContext<SidebarContextValue | null>(null)

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsedState] = useState(false)
  const [preferencesReady, setPreferencesReady] = useState(false)
  const [widthTransitionEnabled, setWidthTransitionEnabled] = useState(false)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw === "1") {
        setCollapsedState(true)
      } else if (raw === "0") {
        setCollapsedState(false)
      } else {
        setCollapsedState(window.innerWidth < MOBILE_BREAKPOINT)
      }
    } catch {
      /* keep false */
    }
    setPreferencesReady(true)
    const t = window.setTimeout(() => setWidthTransitionEnabled(true), 0)
    return () => clearTimeout(t)
  }, [])

  const setCollapsed = useCallback((v: boolean) => {
    setCollapsedState(v)
    try {
      window.localStorage.setItem(STORAGE_KEY, v ? "1" : "0")
    } catch {
      /* ignore */
    }
  }, [])

  const toggle = useCallback(() => {
    setCollapsedState((c) => {
      const next = !c
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0")
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  const effectiveCollapsed = preferencesReady ? collapsed : false

  const value = useMemo(
    () => ({
      effectiveCollapsed,
      setCollapsed,
      toggle,
      preferencesReady,
      widthTransitionEnabled,
    }),
    [effectiveCollapsed, setCollapsed, toggle, preferencesReady, widthTransitionEnabled],
  )

  return (
    <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>
  )
}

export function useSidebarContext() {
  const ctx = useContext(SidebarContext)
  if (!ctx) {
    throw new Error("useSidebarContext must be used within SidebarProvider")
  }
  return ctx
}
