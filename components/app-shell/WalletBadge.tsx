"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { isBodyPortalReady } from "@/lib/uxSafe"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { useI18n } from "@/components/providers/I18nProvider"
import RewardAdButton from "@/components/ads/RewardAdButton"
import Link from "next/link"
import WalletHintBubble from "@/components/onboarding/WalletHintBubble"
import ContextualHelpModal from "@/components/help/ContextualHelpModal"
import { useContextualHelpState } from "@/components/help/useContextualHelp"
import { formatStarCoinCountEnIn } from "@/lib/formatStarCoinsDisplay"
import {
  bootstrapAuthSession,
  refreshAuthSession,
  CREDENTIALS_INCLUDE,
} from "@/lib/sessionClient"
import { createClientId } from "@/lib/clientId"

type PackageRow = {
  id: string
  coins: number
  formattedPrice: string
}

export default function WalletBadge() {
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const { t } = useI18n()
  const [modalOpen, setModalOpen] = useState(false)
  const [purchasing, setPurchasing] = useState<string | null>(null)
  const [canEarnReferral, setCanEarnReferral] = useState<boolean | null>(null)
  const [packages, setPackages] = useState<PackageRow[] | null>(null)
  const [walletHintVisible, setWalletHintVisible] = useState(false)
  const { seen: walletContextSeen, loaded: walletContextLoaded, markSeen: markWalletContextSeen } =
    useContextualHelpState(userId, "wallet_open")
  const [showWalletContextModal, setShowWalletContextModal] = useState(false)
  const walletAnchorRef = useRef<HTMLDivElement>(null)
  const [menuMounted, setMenuMounted] = useState(false)
  const [menuRect, setMenuRect] = useState<DOMRect | null>(null)

  useEffect(() => {
    setMenuMounted(true)
  }, [])

  useLayoutEffect(() => {
    if (!modalOpen || !walletAnchorRef.current) {
      setMenuRect(null)
      return
    }
    const el = walletAnchorRef.current
    const update = () => setMenuRect(el.getBoundingClientRect())
    update()
    window.addEventListener("scroll", update, true)
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update, true)
      window.removeEventListener("resize", update)
    }
  }, [modalOpen])

  useEffect(() => {
    if (!modalOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [modalOpen])

  const dismissWalletHint = useCallback(() => {
    setWalletHintVisible((was) => {
      if (was && userId) {
        void (async () => {
          await bootstrapAuthSession(userId)
          await fetch("/api/user/onboarding", {
            method: "POST",
            credentials: CREDENTIALS_INCLUDE,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ walletTooltipDismissed: true }),
          })
        })().catch(() => {})
      }
      return false
    })
  }, [userId])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    void (async () => {
      await bootstrapAuthSession(userId)
      let r = await fetch("/api/user/onboarding", { credentials: CREDENTIALS_INCLUDE })
      if (r.status === 401) {
        await refreshAuthSession()
        r = await fetch("/api/user/onboarding", { credentials: CREDENTIALS_INCLUDE })
      }
      const d = (await r.json()) as { walletTooltipDismissed?: boolean }
      if (cancelled || d?.walletTooltipDismissed) return
      timer = setTimeout(() => setWalletHintVisible(true), 700)
    })().catch(() => {})
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [userId])

  useEffect(() => {
    if (!modalOpen || !walletContextLoaded || walletContextSeen) {
      if (!modalOpen) setShowWalletContextModal(false)
      return
    }
    const t = setTimeout(() => setShowWalletContextModal(true), 550)
    return () => clearTimeout(t)
  }, [modalOpen, walletContextLoaded, walletContextSeen])

  useEffect(() => {
    if (!userId) return
    void (async () => {
      await bootstrapAuthSession(userId)
      let r = await fetch("/api/referral/earnings", { credentials: CREDENTIALS_INCLUDE })
      if (r.status === 401) {
        await refreshAuthSession()
        r = await fetch("/api/referral/earnings", { credentials: CREDENTIALS_INCLUDE })
      }
      const d = (await r.json()) as { canEarn?: boolean }
      setCanEarnReferral(d?.canEarn ?? false)
    })().catch(() => setCanEarnReferral(null))
  }, [userId])

  useEffect(() => {
    if (!userId || !modalOpen) return
    void (async () => {
      await bootstrapAuthSession(userId)
      let r = await fetch("/api/coin/packages", { credentials: CREDENTIALS_INCLUDE })
      if (r.status === 401) {
        await refreshAuthSession()
        r = await fetch("/api/coin/packages", { credentials: CREDENTIALS_INCLUDE })
      }
      const d = (await r.json()) as { packages?: unknown }
      const rows = Array.isArray(d?.packages)
        ? (d.packages as { id: string; coins: number; formattedPrice: string }[]).map((p) => ({
            id: p.id,
            coins: p.coins,
            formattedPrice: p.formattedPrice,
          }))
        : []
      setPackages(rows)
    })().catch(() => setPackages([]))
  }, [userId, modalOpen])

  if (!userId || !wallet) return null

  const { balance, refresh } = wallet

  const handlePurchase = async (packageId: string) => {
    setPurchasing(packageId)
    try {
      await bootstrapAuthSession(userId)
      const idempotencyKey = createClientId("idemp")
      const res = await fetch("/api/coin/purchase", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId, idempotencyKey }),
      })
      if (res.ok) {
        void refresh()
        setModalOpen(false)
      }
    } catch {
      // ignore
    } finally {
      setPurchasing(null)
    }
  }

  const menuPanel = (
    <div
      className="max-h-[min(85vh,560px)] w-full overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-[#111] p-5 shadow-2xl ts-scrollbar"
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wallet-menu-title"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="wallet-menu-title" className="text-lg font-bold text-white">
          Buy Star Coins
        </h2>
        <button
          type="button"
          onClick={() => setModalOpen(false)}
          className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white"
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      <p className="mb-4 text-sm text-white/70">{t("walletGuide.buySubtitle")}</p>
      <div className="mb-4 flex justify-center">
        <RewardAdButton />
      </div>
      <div className="mb-2 text-xs font-semibold text-white/60">{t("walletGuide.orBuyCoins")}</div>
      <div className="space-y-2">
        {(packages ?? []).map((pkg) => (
          <button
            key={pkg.id}
            type="button"
            onClick={() => void handlePurchase(pkg.id)}
            disabled={purchasing !== null}
            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:bg-white/10 disabled:opacity-60 ts-focus-ring"
          >
            <span className="font-semibold text-white">{pkg.formattedPrice}</span>
            <span className="text-sm text-[var(--ts-accent)]">
                    {formatStarCoinCountEnIn(pkg.coins)} {t("walletGuide.coinsLabel")}
                  </span>
          </button>
        ))}
        {packages && packages.length === 0 && (
          <p className="text-sm text-white/50">{t("walletGuide.loadingPackages")}</p>
        )}
      </div>
      {canEarnReferral === false && (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="text-xs font-semibold text-amber-400">Upgrade to earn</p>
          <p className="mt-1 text-xs text-white/70">
            Unlock referral income when people you invite tip creators.
          </p>
          <Link
            href="/settings"
            className="mt-2 inline-block text-xs font-semibold text-[var(--ts-accent)] hover:underline"
          >
            Upgrade to Pro or Elite →
          </Link>
        </div>
      )}

      <p className="mt-4 text-xs text-white/50">
        {t("walletGuide.currentBalance")}{" "}
        {typeof balance === "number" ? formatStarCoinCountEnIn(balance) : "—"}{" "}
        {t("walletGuide.coinsLabel")}
      </p>
    </div>
  )

  return (
    <>
      <div ref={walletAnchorRef} className="relative z-[60] overflow-visible">
        <button
          type="button"
          onClick={() => {
            dismissWalletHint()
            setModalOpen(true)
          }}
          className="inline-flex items-center gap-2 rounded-[var(--ts-radius)] bg-white/5 px-3 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10 ts-focus-ring"
          aria-label={t("walletGuide.walletBalanceAria")}
          title={t("walletGuide.starCoinsTitle")}
          aria-expanded={modalOpen}
          aria-haspopup="dialog"
        >
          <span className="text-[var(--ts-accent)]">⭐</span>
          <span className="tabular-nums">
            {typeof balance === "number"
              ? `${formatStarCoinCountEnIn(balance)} ${t("walletGuide.coinsLabel")}`
              : "—"}
          </span>
        </button>
        <WalletHintBubble
          visible={walletHintVisible}
          message={t("onboarding.walletTooltip")}
          gotItLabel={t("onboarding.gotIt")}
          onDismiss={dismissWalletHint}
          anchorRef={walletAnchorRef}
        />
      </div>

      <ContextualHelpModal
        open={showWalletContextModal}
        title={t("contextualHelp.walletOpen.title")}
        body={t("contextualHelp.walletOpen.body")}
        onDismiss={() => {
          markWalletContextSeen()
          setShowWalletContextModal(false)
        }}
      />

      {modalOpen &&
        menuMounted &&
        menuRect &&
        isBodyPortalReady() &&
        createPortal(
          <>
            <button
              type="button"
              className="fixed inset-0 z-[9998] cursor-default bg-black/25"
              aria-label="Close wallet menu"
              onClick={() => setModalOpen(false)}
            />
            <div
              className="fixed z-[9999]"
              style={{
                top: menuRect.bottom + 8,
                right: Math.max(8, window.innerWidth - menuRect.right),
                width: "min(28rem, calc(100vw - 1.5rem))",
              }}
            >
              {menuPanel}
            </div>
          </>,
          document.body,
        )}
    </>
  )
}
