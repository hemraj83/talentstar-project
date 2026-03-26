"use client"

import {
  useCallback,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react"
import { motion, AnimatePresence } from "framer-motion"

type Ripple = { id: number; x: number; y: number }

export default function RippleButton({
  children,
  className = "",
  onClick,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  const [ripples, setRipples] = useState<Ripple[]>([])
  const seq = useRef(0)

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      const id = ++seq.current
      setRipples((r) => [
        ...r.slice(-4),
        { id, x: e.clientX - rect.left, y: e.clientY - rect.top },
      ])
      window.setTimeout(() => {
        setRipples((r) => r.filter((x) => x.id !== id))
      }, 600)
      onClick?.(e)
    },
    [onClick],
  )

  return (
    <button
      type={type}
      {...rest}
      onClick={handleClick}
      className={`relative overflow-hidden ${className}`}
    >
      <AnimatePresence>
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            className="pointer-events-none absolute h-[200%] w-[200%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/25"
            style={{ left: r.x, top: r.y }}
            initial={{ scale: 0, opacity: 0.45 }}
            animate={{ scale: 1, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
      </AnimatePresence>
      <span className="relative z-[1] [display:contents]">{children}</span>
    </button>
  )
}
