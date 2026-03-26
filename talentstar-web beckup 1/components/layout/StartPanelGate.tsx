"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { useStartPanel } from "@/components/layout/start-panel-context"

const StartPanel = dynamic(() => import("@/components/layout/StartPanel"), {
  ssr: false,
})

/**
 * Mounts the Start Panel chunk only after the user opens the menu once,
 * while keeping the component mounted afterward so exit animations work.
 */
export default function StartPanelGate() {
  const { open } = useStartPanel()
  const [everOpened, setEverOpened] = useState(false)

  useEffect(() => {
    if (open) setEverOpened(true)
  }, [open])

  if (!everOpened && !open) return null

  return <StartPanel />
}
