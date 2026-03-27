"use client"

import Image from "next/image"
import { useState } from "react"
import { FaImage } from "react-icons/fa"

/** Tiny JPEG used as `blurDataURL` for all dynamic thumbnails. */
export const DEFAULT_THUMB_BLUR =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWGRkqGx0f/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="

type Props = {
  src: string
  alt: string
  className?: string
  style?: React.CSSProperties
  loading?: "eager" | "lazy"
  priority?: boolean
}

function shouldUnoptimize(src: string): boolean {
  return (
    src.startsWith("data:") ||
    src.startsWith("blob:") ||
    /^https?:\/\//i.test(src) ||
    src.endsWith(".svg")
  )
}

/**
 * Next/Image thumbnail with blur placeholder and broken-image fallback.
 */
export default function VideoThumbnailImage({
  src,
  alt,
  className = "",
  style,
  loading = "lazy",
  priority = false,
}: Props) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        className={`absolute inset-0 flex items-center justify-center bg-zinc-800/90 object-cover ring-1 ring-white/10 ${className}`}
        style={style}
        role="img"
        aria-label={alt || "Thumbnail unavailable"}
      >
        <FaImage className="h-10 w-10 text-zinc-500" aria-hidden />
      </div>
    )
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(max-width: 640px) 100vw, (max-width: 1200px) 50vw, 320px"
      className={`object-cover ${className}`}
      style={style}
      loading={loading}
      priority={priority}
      placeholder="blur"
      blurDataURL={DEFAULT_THUMB_BLUR}
      unoptimized={shouldUnoptimize(src)}
      onError={() => setFailed(true)}
    />
  )
}
