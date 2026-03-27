"use client"

import Link from "next/link"
import { FaCog, FaSignOutAlt, FaUser } from "react-icons/fa"

export default function ProfileMenu({ onClose }: { onClose: () => void }) {
  return (
    <div className="w-64 rounded-xl border border-white/10 bg-[var(--ts-bg-2)]/98 p-2 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-full ts-profile-avatar-bg text-sm font-bold text-white">
          TS
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">TalentStar Creator</div>
          <div className="text-[11px] text-white/45">Level · Streak · Trust</div>
        </div>
      </div>
      <div className="mt-2 space-y-0.5">
        <Link
          href="/profile/talentkid"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/85 transition hover:bg-white/10"
          onClick={onClose}
        >
          <FaUser className="h-3.5 w-3.5 text-white/50" />
          Profile
        </Link>
        <Link
          href="/dashboard"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/85 transition hover:bg-white/10"
          onClick={onClose}
        >
          Earnings
        </Link>
        <Link
          href="/settings"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/85 transition hover:bg-white/10"
          onClick={onClose}
        >
          <FaCog className="h-3.5 w-3.5 text-white/50" />
          Settings
        </Link>
        <button
          type="button"
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-white/50"
          disabled
        >
          <FaSignOutAlt className="h-3.5 w-3.5" />
          Sign out (soon)
        </button>
      </div>
    </div>
  )
}
