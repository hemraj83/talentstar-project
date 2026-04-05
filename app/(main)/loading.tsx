/**
 * Root loading UI for the `app` segment (shown during navigation while server components resolve).
 */
export default function Loading() {
  return (
    <div className="min-h-[40vh] rounded-2xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
  )
}
