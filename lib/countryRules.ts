/**
 * Country-level rules (tax placeholders). Server-side only.
 */

/** Future GST / VAT hooks — returns effective rate 0–1 */
export function getTaxRate(countryCode: string): number {
  const c = countryCode.toUpperCase()
  if (c === "IN") return 0.18 // GST placeholder (display / invoicing only)
  if (c === "AE") return 0
  if (c === "US") return 0
  if (c === "DE") return 0.19 // VAT placeholder for EU example
  return 0
}

export function getCountryTaxLabel(countryCode: string): string | null {
  const c = countryCode.toUpperCase()
  if (c === "IN") return "GST (placeholder)"
  if (c === "AE") return null
  return null
}
