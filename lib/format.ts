export function formatCount(n: number): string {
  if (n < 1000) return `${n}`
  if (n < 1_000_000) return `${stripZeros((n / 1000).toFixed(1))}K`
  if (n < 1_000_000_000) return `${stripZeros((n / 1_000_000).toFixed(1))}M`
  return `${stripZeros((n / 1_000_000_000).toFixed(1))}B`
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m)
  const ss = String(sec).padStart(2, "0")
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

function stripZeros(v: string) {
  return v.replace(/\.0$/, "")
}

