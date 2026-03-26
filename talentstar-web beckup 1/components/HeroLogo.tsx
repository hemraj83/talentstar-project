import PlayStar from "@/components/icons/PlayStar"

/* Premium gold → orange (Oscar/IIFA style) */
const talentGradient = {
  backgroundImage:
    "linear-gradient(180deg, #FFD700 0%, #FFC300 25%, #FFA500 55%, #FF8C00 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
} as React.CSSProperties

const starBoxGradient = {
  background:
    "linear-gradient(180deg, #FFD700 0%, #FFC300 28%, #FFA500 55%, #FF8C00 100%)",
  boxShadow:
    "0 0 24px rgba(255, 215, 0, 0.45), 0 0 48px rgba(255, 195, 0, 0.25), 0 4px 20px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25)",
} as React.CSSProperties

export default function HeroLogo() {
  return (
    <div className="relative flex flex-col items-center justify-center gap-6 text-center">
      {/* Premium glow behind logo */}
      <div
        className="pointer-events-none absolute inset-0 -top-16 flex items-center justify-center"
        aria-hidden
      >
        <div
          className="h-56 w-[130%] max-w-[600px] rounded-full blur-3xl opacity-60"
          style={{
            background:
              "radial-gradient(ellipse 65% 45% at center, rgba(255, 215, 0, 0.4), rgba(255, 195, 0, 0.2), rgba(255, 140, 0, 0.08), transparent 60%)",
            boxShadow:
              "0 0 100px rgba(255, 215, 0, 0.25), 0 0 160px rgba(255, 195, 0, 0.12)",
          }}
        />
      </div>

      <div className="relative flex flex-col items-center gap-4">
        {/* Row: TALENT + STAR + PlayStar (large, centered) */}
        <div
          className="flex flex-wrap items-center justify-center gap-3 sm:gap-4"
          style={{
            filter:
              "drop-shadow(0 0 20px rgba(255, 215, 0, 0.4)) drop-shadow(0 0 40px rgba(255, 195, 0, 0.2)) drop-shadow(0 4px 16px rgba(0, 0, 0, 0.4))",
          }}
        >
          <span
            className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl md:text-6xl lg:text-7xl"
            style={talentGradient}
          >
            TALENT
          </span>
          <span className="rounded px-3 py-2 sm:px-4 sm:py-2.5" style={starBoxGradient}>
            <span className="text-3xl font-extrabold leading-tight tracking-tight text-black sm:text-4xl md:text-5xl lg:text-6xl">
              STAR
            </span>
          </span>
          <span className="flex h-14 w-14 shrink-0 drop-shadow-[0_0_24px_rgba(255,215,0,0.55)] sm:h-16 sm:w-16 md:h-20 md:w-20 lg:h-24 lg:w-24">
            <PlayStar />
          </span>
        </div>
        {/* Subtitle */}
        <p className="max-w-[420px] text-sm font-medium tracking-wide text-white/90 sm:text-base md:text-lg">
          The Global Stage for Every Talent
        </p>
      </div>

      {/* Bottom glow */}
      <div
        className="pointer-events-none absolute -bottom-10 left-1/2 h-28 w-72 -translate-x-1/2 rounded-full blur-2xl opacity-35"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(255, 215, 0, 0.3), transparent 65%)",
        }}
        aria-hidden
      />
    </div>
  )
}
