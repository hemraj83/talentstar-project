/**
 * Deterministic display string from an ISO timestamp — no locale/timezone drift between SSR and client.
 */
export function formatIsoDateUtc(iso: string): string {
  const s = iso.trim()
  const day = s.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day
  return s.slice(0, 10) || "—"
}
