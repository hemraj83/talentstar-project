/**
 * Featured category chips on the home rail — navigate to dedicated hubs (not `/categories/[slug]`).
 */
export const SPECIAL_CATEGORY_ROUTES = [
  { id: "live", label: "🔴 Live", route: "/live" },
  { id: "reels", label: "🎬 Reels", route: "/shorts" },
] as const

export type SpecialCategoryRoute = (typeof SPECIAL_CATEGORY_ROUTES)[number]

export function isSpecialCategoryRouteActive(pathname: string | null, route: string): boolean {
  if (!pathname) return false
  if (pathname === route) return true
  if (route === "/") return false
  if (pathname.startsWith(`${route}/`)) return true
  return false
}

export function isAnySpecialCategoryPath(pathname: string | null): boolean {
  if (!pathname) return false
  return SPECIAL_CATEGORY_ROUTES.some((s) => isSpecialCategoryRouteActive(pathname, s.route))
}
