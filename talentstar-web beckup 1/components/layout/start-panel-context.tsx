"use client"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"

type StartPanelContextValue = {
  open: boolean
  openPanel: () => void
  closePanel: () => void
  toggle: () => void
}

const StartPanelContext = createContext<StartPanelContextValue | null>(null)

export function StartPanelProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)

  const openPanel = useCallback(() => setOpen(true), [])
  const closePanel = useCallback(() => setOpen(false), [])
  const toggle = useCallback(() => setOpen((o) => !o), [])

  const value = useMemo(
    () => ({ open, openPanel, closePanel, toggle }),
    [open, openPanel, closePanel, toggle],
  )

  return (
    <StartPanelContext.Provider value={value}>{children}</StartPanelContext.Provider>
  )
}

export function useStartPanel() {
  const ctx = useContext(StartPanelContext)
  if (!ctx) {
    throw new Error("useStartPanel must be used within StartPanelProvider")
  }
  return ctx
}
