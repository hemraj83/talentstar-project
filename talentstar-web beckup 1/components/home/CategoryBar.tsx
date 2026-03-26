"use client"

import Link from "next/link"
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { FaChevronLeft, FaChevronRight } from "react-icons/fa"
import { usePathname } from "next/navigation"
import {
  SPECIAL_CATEGORY_ROUTES,
  isAnySpecialCategoryPath,
  isSpecialCategoryRouteActive,
} from "@/lib/specialCategoryRoutes"

/** Home + category rail (slug + label). Includes `all` for maps; bar renders All separately first. */
export const HOME_FEED_CATEGORIES = [
  { slug: "all", label: "All" },
  { slug: "singing", label: "Singing" },
  { slug: "dance", label: "Dance" },
  { slug: "acting", label: "Acting" },
  { slug: "comedy", label: "Comedy" },
  { slug: "magic", label: "Magic" },
  { slug: "gymnastics", label: "Gymnastics" },
  { slug: "yoga", label: "Yoga" },
  { slug: "voice", label: "Voice" },
  { slug: "math", label: "Math" },
  { slug: "unique", label: "Unique" },
  { slug: "inspiring", label: "Inspiring" },
  { slug: "limitless", label: "Limitless" },
] as const

/** Talent-only chips (after All + special hubs). */
export const TALENT_CATEGORY_CHIPS = HOME_FEED_CATEGORIES.filter((c) => c.slug !== "all")

/** Map display label → slug (legacy helpers). */
export const CATEGORY_DISPLAY_TO_SLUG: Record<string, string> = Object.fromEntries(
  HOME_FEED_CATEGORIES.map((c) => [c.label, c.slug]),
)

/** Map slug → display label for URL sync. */
export const SLUG_TO_DISPLAY: Record<string, string> = Object.fromEntries(
  HOME_FEED_CATEGORIES.map((c) => [c.slug, c.label]),
)

const ALL_EXPLORE_HREF = "/categories"

function hrefForTalentSlug(slug: string): string {
  return `/categories/${encodeURIComponent(slug)}`
}

/** Slug for talent chip active state; empty when no talent row should highlight (home, /categories index, special hubs). */
function activeTalentSlugFromPathname(pathname: string | null): string {
  if (!pathname || pathname === "/") return ""
  const norm = pathname.replace(/\/$/, "") || "/"
  if (norm === "/categories") return ""
  const m = /^\/categories\/([^/]+)/.exec(pathname)
  if (m?.[1]) {
    const seg = decodeURIComponent(m[1]).toLowerCase()
    if (seg === "ai") return "math"
    return SLUG_TO_DISPLAY[seg] ? seg : ""
  }
  return ""
}

const SCROLL_STEP_PX = 300

function chipClass(isActive: boolean, variant: "default" | "all" = "default") {
  const inactiveBase =
    variant === "all"
      ? "border border-purple-500/40 bg-neutral-800 font-semibold text-neutral-200 hover:bg-neutral-700"
      : "bg-neutral-800 text-neutral-200 hover:bg-neutral-700"
  return `
    inline-flex shrink-0 cursor-pointer items-center justify-start rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200
    focus-visible:ring-2 focus-visible:ring-violet-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ts-bg)]
    ${
      isActive
        ? "scale-105 bg-purple-500 text-white shadow-md ring-1 ring-purple-400/50"
        : `${inactiveBase} hover:scale-[1.02] hover:brightness-110`
    }
  `
}

function CategoryChip({
  href,
  isActive,
  variant = "default",
  children,
}: {
  href: string
  isActive: boolean
  variant?: "default" | "all"
  children: ReactNode
}) {
  return (
    <div className="inline-block shrink-0 whitespace-nowrap">
      <Link
        href={href}
        scroll={false}
        data-active={isActive ? "true" : undefined}
        className={chipClass(isActive, variant)}
      >
        {children}
      </Link>
    </div>
  )
}

function CategoryBarInner() {
  const scrollRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const activeTalentSlug = useMemo(() => activeTalentSlugFromPathname(pathname), [pathname])
  const onSpecialPath = useMemo(() => isAnySpecialCategoryPath(pathname), [pathname])

  const isAllExploreActive = useMemo(() => {
    if (!pathname) return false
    return pathname.replace(/\/$/, "") === "/categories"
  }, [pathname])

  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollEdges = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const { scrollLeft, scrollWidth, clientWidth } = el
    setCanScrollLeft(scrollLeft > 4)
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4)
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    updateScrollEdges()
    el.addEventListener("scroll", updateScrollEdges, { passive: true })
    const ro = new ResizeObserver(() => {
      queueMicrotask(updateScrollEdges)
    })
    ro.observe(el)
    return () => {
      el.removeEventListener("scroll", updateScrollEdges)
      ro.disconnect()
    }
  }, [updateScrollEdges, pathname])

  const scrollBy = useCallback((delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: "smooth" })
  }, [])

  return (
    <div className="sticky top-[57px] z-40 -mx-4 border-b border-white/[0.06] bg-[var(--ts-bg)]/95 px-4 pb-3 backdrop-blur-sm sm:-mx-6 sm:px-6">
      <div className="relative w-full overflow-hidden">
        <button
          type="button"
          aria-label="Scroll categories left"
          disabled={!canScrollLeft}
          onClick={() => scrollBy(-SCROLL_STEP_PX)}
          className={`
            absolute left-0 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/70 text-white shadow-md backdrop-blur-sm transition
            hover:bg-black/85 focus-visible:outline focus-visible:ring-2 focus-visible:ring-purple-400/60 disabled:pointer-events-none disabled:opacity-25 sm:flex
          `}
        >
          <FaChevronLeft className="h-4 w-4" aria-hidden />
        </button>

        <div
          ref={scrollRef}
          className="scrollbar-hide flex flex-nowrap items-stretch justify-start gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain scroll-smooth whitespace-nowrap px-8 py-2 [touch-action:pan-x]"
        >
          <CategoryChip href={ALL_EXPLORE_HREF} isActive={isAllExploreActive} variant="all">
            All
          </CategoryChip>

          {SPECIAL_CATEGORY_ROUTES.map(({ id, label, route }) => {
            const isActive = isSpecialCategoryRouteActive(pathname, route)
            return (
              <CategoryChip key={id} href={route} isActive={isActive}>
                {label}
              </CategoryChip>
            )
          })}

          {TALENT_CATEGORY_CHIPS.map(({ slug, label }) => {
            const isActive =
              !onSpecialPath && activeTalentSlug.toLowerCase() === slug.toLowerCase()
            const href = hrefForTalentSlug(slug)
            return (
              <CategoryChip key={slug} href={href} isActive={isActive}>
                {label}
              </CategoryChip>
            )
          })}
        </div>

        <button
          type="button"
          aria-label="Scroll categories right"
          disabled={!canScrollRight}
          onClick={() => scrollBy(SCROLL_STEP_PX)}
          className={`
            absolute right-0 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-black/70 text-white shadow-md backdrop-blur-sm transition
            hover:bg-black/85 focus-visible:outline focus-visible:ring-2 focus-visible:ring-purple-400/60 disabled:pointer-events-none disabled:opacity-25 sm:flex
          `}
        >
          <FaChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  )
}

export default memo(CategoryBarInner)
