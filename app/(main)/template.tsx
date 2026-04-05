/**
 * Segment template remounts on navigations; keep shell static — page fade lives on
 * `PageTransition` + `ts-page-in` (opacity only, no extra motion wrapper).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return children
}
