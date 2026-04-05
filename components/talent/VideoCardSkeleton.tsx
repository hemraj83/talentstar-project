"use client"

/** Mirrors `VideoCard` layout — blocks use shared `.ts-skeleton` only (no separate skeleton components). */
export default function VideoCardSkeleton() {
  return (
    <div className="ts-card overflow-hidden rounded-[var(--ts-radius)]">
      <div className="relative aspect-video w-full">
        <div className="absolute inset-0 ts-skeleton" />
        <div className="absolute bottom-2 left-2 h-4 w-24 rounded-lg ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
        <div className="absolute bottom-2 right-2 h-4 w-16 rounded-lg ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
      </div>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 shrink-0 rounded-xl ts-skeleton ring-1 ring-[var(--ts-border-card)]" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-4/5 rounded ts-skeleton" />
            <div className="h-3 w-2/5 rounded ts-skeleton" />
          </div>
        </div>
        <div className="mt-4 h-4 w-2/3 rounded ts-skeleton" />
      </div>
    </div>
  )
}
