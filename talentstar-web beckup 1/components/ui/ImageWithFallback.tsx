"use client"

import { useState } from "react"
import { FaImage } from "react-icons/fa"

type Props = {
  src: string
  alt?: string
  loading?: "lazy" | "eager"
  decoding?: "async" | "sync" | "auto"
  className?: string
  /** Optional: custom fallback content */
  fallback?: React.ReactNode
}

/**
 * Image component with fail-safe fallback when load fails.
 * Shows a gray placeholder with icon instead of broken image.
 */
export default function ImageWithFallback({
  src,
  alt = "",
  loading = "lazy",
  decoding = "async",
  className = "",
  fallback,
}: Props) {
  const [errored, setErrored] = useState(false)

  if (errored) {
    if (fallback) return <>{fallback}</>
    return (
      <div
        className={`flex items-center justify-center bg-zinc-800/80 ring-1 ring-white/10 ${className}`}
        role="img"
        aria-label={alt || "Image unavailable"}
      >
        <FaImage className="h-8 w-8 text-zinc-500" aria-hidden />
      </div>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      className={className}
      onError={() => setErrored(true)}
    />
  )
}
