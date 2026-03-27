"use client"

import Link from "next/link"
import useAnonUserId from "@/lib/useAnonUserId"
import { useI18n } from "@/components/providers/I18nProvider"
import ReferralEarningsCard from "@/components/referral/ReferralEarningsCard"

export default function SettingsPage() {
  const userId = useAnonUserId()
  const { t } = useI18n()

  return (
    <div className="space-y-6">
      <div>
        <div className="text-sm text-[var(--ts-text-2)]">Preferences</div>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
          Settings
        </h1>
      </div>

      <Link
        href="/settings/help"
        className="group flex items-center justify-between rounded-[var(--ts-radius)] border border-white/10 bg-[var(--ts-bg-card)] px-5 py-4 shadow-[0_4px_24px_rgba(0,0,0,0.35)] transition hover:border-[var(--ts-primary)]/25 hover:bg-white/[0.03] ts-focus-ring"
      >
        <div>
          <div className="text-sm font-semibold text-white">{t("helpCenter.settingsLinkTitle")}</div>
          <div className="mt-0.5 text-sm text-[var(--ts-text-2)]">
            {t("helpCenter.settingsLinkSubtitle")}
          </div>
        </div>
        <span className="text-lg text-[var(--ts-text-2)] transition group-hover:text-[var(--ts-primary)]">
          →
        </span>
      </Link>

      <ReferralEarningsCard userId={userId} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Account security" subtitle="Auth, 2FA, and sessions (planned)">
          <ul className="space-y-2 text-sm text-white/75">
            <li>JWT-based sessions (server)</li>
            <li>Email verification; AI Trust Score (0–100) for distribution & monetization</li>
            <li>Optional 2FA for creators/admins</li>
          </ul>
        </Card>
        <Card title="Privacy" subtitle="Visibility and reporting (planned)">
          <ul className="space-y-2 text-sm text-white/75">
            <li>Content reporting + moderation queue</li>
            <li>Block / mute</li>
            <li>Creator safety controls</li>
          </ul>
        </Card>
        <Card title="Streaming" subtitle="Quality & latency (planned)">
          <ul className="space-y-2 text-sm text-white/75">
            <li>Adaptive bitrate (HLS/DASH)</li>
            <li>Encrypted streaming</li>
            <li>Secure stream keys</li>
          </ul>
        </Card>
        <Card title="Notifications" subtitle="Live reminders (planned)">
          <ul className="space-y-2 text-sm text-white/75">
            <li>New upload alerts</li>
            <li>Go-live reminders</li>
            <li>Tips and rewards events</li>
          </ul>
        </Card>
      </div>
    </div>
  )
}

function Card({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className="ts-card rounded-3xl p-5">
      <div className="text-sm font-semibold text-white">{title}</div>
      <div className="mt-1 text-sm text-[var(--ts-text-2)]">{subtitle}</div>
      <div className="mt-4">{children}</div>
    </div>
  )
}

