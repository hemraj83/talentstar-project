"use client"

import Link from "next/link"
import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion } from "framer-motion"
import {
  FaChartLine,
  FaCog,
  FaCrown,
  FaQuestionCircle,
  FaTimes,
  FaUpload,
  FaUser,
  FaUsers,
  FaWallet,
  FaBookmark,
} from "react-icons/fa"
import { useStartPanel } from "@/components/layout/start-panel-context"
import { isBodyPortalReady } from "@/lib/uxSafe"

type RowProps = {
  href: string
  icon: ReactNode
  label: string
  onNavigate: () => void
}

function PanelRow({ href, icon, label, onNavigate }: RowProps) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/90 transition duration-200 hover:bg-white/[0.08] ts-focus-ring"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-[var(--ts-primary)]">
        {icon}
      </span>
      <span>{label}</span>
    </Link>
  )
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-white/40">
      {children}
    </h3>
  )
}

export default function StartPanel() {
  const { open, closePanel } = useStartPanel()
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const canUseDOM = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePanel()
    }
    if (open) {
      document.addEventListener("keydown", onKey)
      const prev = document.body.style.overflow
      document.body.style.overflow = "hidden"
      return () => {
        document.removeEventListener("keydown", onKey)
        document.body.style.overflow = prev
      }
    }
  }, [open, closePanel])

  if (!canUseDOM) return null
  if (!isBodyPortalReady()) return null

  return createPortal(
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="start-panel-backdrop"
            role="presentation"
            className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closePanel}
          />
          <motion.aside
            key="start-panel-sheet"
            ref={panelRef}
            id="start-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="fixed right-0 top-0 z-[101] flex h-full w-[min(100vw,360px)] flex-col border-l border-white/10 bg-[var(--ts-bg)] shadow-2xl sm:w-[min(100vw,380px)]"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "tween", duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-4">
              <h2 id={titleId} className="text-lg font-bold tracking-tight text-white">
                Menu
              </h2>
              <button
                type="button"
                onClick={closePanel}
                className="rounded-xl p-2 text-white/60 transition hover:bg-white/10 hover:text-white ts-focus-ring"
                aria-label="Close"
              >
                <FaTimes className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 ts-scrollbar">
              <section className="mb-6">
                <SectionTitle>Account</SectionTitle>
                <div className="flex flex-col gap-0.5">
                  <PanelRow
                    href="/profile/talentkid"
                    label="Profile"
                    icon={<FaUser className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                  <PanelRow
                    href="/profile/talentkid"
                    label="Followers"
                    icon={<FaUsers className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                  <PanelRow
                    href="/subscriptions"
                    label="Subscriptions"
                    icon={<FaBookmark className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                </div>
              </section>
              <section className="mb-6">
                <SectionTitle>Creator Tools</SectionTitle>
                <div className="flex flex-col gap-0.5">
                  <PanelRow
                    href="/upload"
                    label="Upload"
                    icon={<FaUpload className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                  <PanelRow
                    href="/studio"
                    label="Creator Studio"
                    icon={<FaCrown className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                  <PanelRow
                    href="/analytics"
                    label="Analytics"
                    icon={<FaChartLine className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                  <PanelRow
                    href="/wallet"
                    label="Earnings"
                    icon={<FaWallet className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                </div>
              </section>
              <section>
                <SectionTitle>System</SectionTitle>
                <div className="flex flex-col gap-0.5">
                  <PanelRow
                    href="/settings"
                    label="Settings"
                    icon={<FaCog className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                  <PanelRow
                    href="/settings/help"
                    label="Help"
                    icon={<FaQuestionCircle className="h-4 w-4" />}
                    onNavigate={closePanel}
                  />
                </div>
              </section>
            </nav>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}
