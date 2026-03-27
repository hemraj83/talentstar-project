"use client"

import { useCallback, useEffect, useState } from "react"

/**
 * IntersectionObserver gate for video preview / heavy hover effects.
 * rootMargin preloads slightly before the card enters the viewport.
 */
export function useMediaInView() {
  const [node, setNode] = useState<Element | null>(null)
  const [inView, setInView] = useState(false)

  const ref = useCallback((el: Element | null) => {
    setNode(el)
  }, [])

  useEffect(() => {
    if (!node || typeof IntersectionObserver === "undefined") {
      if (!node) setInView(false)
      return
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        setInView(e.isIntersecting)
      },
      {
        root: null,
        rootMargin: "80px 0px 120px 0px",
        threshold: 0.01,
      },
    )
    obs.observe(node)
    return () => obs.disconnect()
  }, [node])

  return { ref, inView }
}
