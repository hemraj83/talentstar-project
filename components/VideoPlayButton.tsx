"use client"

/**
 * YouTube-style play button for video thumbnails: gold gradient, depth, sharp triangle.
 * Parent card should use "group" for hover scale/glow.
 */
export default function VideoPlayButton({ pulse = false }: { pulse?: boolean }) {
  return (
    <div
      className={[
        "ts-play-btn relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full sm:h-16 sm:w-16",
        pulse ? "ts-play-pulse" : "",
      ].join(" ")}
      style={{
        background:
          "linear-gradient(145deg, #FFD700 0%, #FFC300 28%, #FFA500 65%, #FF8C00 100%)",
        boxShadow:
          "0 6px 24px rgba(0,0,0,0.45), 0 0 0 1px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.4)",
      }}
      aria-hidden
    >
      {/* Inner highlight */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            "radial-gradient(ellipse 70% 40% at 50% 30%, rgba(255,255,255,0.35), transparent 55%)",
        }}
      />
      {/* Sharp play triangle, centered */}
      <svg
        className="relative ml-0.5 h-5 w-5 sm:h-6 sm:w-6"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
      >
        <path
          d="M8 6v12l9-6-9-6z"
          fill="white"
          style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.35))" }}
        />
      </svg>
    </div>
  )
}
