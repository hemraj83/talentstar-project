"use client"

import { useI18n } from "@/components/providers/I18nProvider"

export default function ContextualHelpModal({
  open,
  title,
  body,
  onDismiss,
}: {
  open: boolean
  title: string
  body: string
  onDismiss: () => void
}) {
  const { t } = useI18n()
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contextual-help-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[var(--ts-bg)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="contextual-help-title" className="text-lg font-bold text-white">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-white/80">{body}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="mt-5 w-full rounded-xl bg-[var(--ts-primary)] py-2.5 text-sm font-semibold text-white transition hover:opacity-95 ts-focus-ring"
        >
          {t("onboarding.gotIt")}
        </button>
      </div>
    </div>
  )
}
