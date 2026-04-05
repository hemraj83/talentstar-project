/**
 * Login — centered card; no main AppShell (uses root `app/layout.tsx`).
 */
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--ts-bg)] text-[var(--ts-text)]">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(120,80,255,0.12),_transparent_55%)]" />
      <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
        {children}
      </div>
    </div>
  )
}
