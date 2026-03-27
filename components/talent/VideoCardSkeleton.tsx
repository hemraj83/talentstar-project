"use client"

export default function VideoCardSkeleton() {
  return (
    <div className="ts-card overflow-hidden rounded-[var(--ts-radius)]">
      <div className="relative aspect-video w-full bg-black/30">
        <div className="absolute inset-0 ts-skeleton-shimmer" />
        <div className="absolute bottom-2 left-2 h-4 w-24 rounded-lg bg-white/5 ring-1 ring-white/10" />
        <div className="absolute bottom-2 right-2 h-4 w-16 rounded-lg bg-white/5 ring-1 ring-white/10" />
      </div>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/5 ring-1 ring-white/10" />
          <div className="min-w-0 flex-1">
            <div className="h-4 w-4/5 rounded bg-white/5 ts-skeleton-shimmer" />
            <div className="mt-3 h-3 w-2/5 rounded bg-white/5 ts-skeleton-shimmer" />
          </div>
        </div>
        <div className="mt-4 h-4 w-2/3 rounded bg-white/5 ts-skeleton-shimmer" />
      </div>
    </div>
  )
}

