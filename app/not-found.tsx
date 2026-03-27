import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-16">
      <div className="w-full max-w-md space-y-6 text-center">
        <div className="flex justify-center">
          <span className="text-8xl font-extrabold text-white/10">404</span>
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-white">Page not found</h1>
          <p className="text-sm text-white/60">
            The content may have been removed or never existed.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="rounded-xl ts-btn-gradient px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 ts-focus-ring"
          >
            Go Home
          </Link>
          <Link
            href="/trending"
            className="rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 ts-focus-ring"
          >
            Explore Videos
          </Link>
        </div>
      </div>
    </div>
  )
}
