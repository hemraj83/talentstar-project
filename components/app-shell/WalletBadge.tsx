"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { isBodyPortalReady } from "@/lib/uxSafe"
import { useMounted } from "@/hooks/useMounted"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { useWalletSimOptional, type CoinPackId } from "@/components/wallet/WalletSimProvider"
import { COIN_PACK_ROWS } from "@/lib/coinPackages"
import { useI18n } from "@/components/providers/I18nProvider"
import RewardAdButton from "@/components/ads/RewardAdButton"
import Link from "next/link"
import WalletHintBubble from "@/components/onboarding/WalletHintBubble"
import ContextualHelpModal from "@/components/help/ContextualHelpModal"
import { useContextualHelpState } from "@/components/help/useContextualHelp"
import { formatStarCoinCountEnIn } from "@/lib/formatStarCoinsDisplay"
import { refreshAuthSession, CREDENTIALS_INCLUDE } from "@/lib/sessionClient"

export default function WalletBadge() {
  const mounted = useMounted()
  const userId = useAnonUserId()
  const apiWallet = useWalletOptional()
  const walletSim = useWalletSimOptional()
  const { t } = useI18n()
  const [modalOpen, setModalOpen] = useState(false)
  const [purchasing, setPurchasing] = useState<string | null>(null)
  const [canEarnReferral, setCanEarnReferral] = useState<boolean | null>(null)
  const [walletHintVisible, setWalletHintVisible] = useState(false)
  const { seen: walletContextSeen, loaded: walletContextLoaded, markSeen: markWalletContextSeen } =
    useContextualHelpState(userId, "wallet_open")
  const [showWalletContextModal, setShowWalletContextModal] = useState(false)
  const walletAnchorRef = useRef<HTMLDivElement>(null)
  const [menuRect, setMenuRect] = useState<DOMRect | null>(null)

  useEffect(() => {
    if (!modalOpen || !walletAnchorRef.current) {
      setMenuRect(null)
      return
    }
    const el = walletAnchorRef.current
    const update = () => setMenuRect(el.getBoundingClientRect())
    update()
    const t = window.requestAnimationFrame(() => update())
    window.addEventListener("scroll", update, true)
    window.addEventListener("resize", update)
    return () => {
      window.cancelAnimationFrame(t)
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
          let r = await fetch("/api/user/onboarding", {
            method: "POST",
            credentials: CREDENTIALS_INCLUDE,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ walletTooltipDismissed: true }),
          })
          if (r.status === 401) {
            await refreshAuthSession()
            await fetch("/api/user/onboarding", {
              method: "POST",
              credentials: CREDENTIALS_INCLUDE,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ walletTooltipDismissed: true }),
            })
          }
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
      let r = await fetch("/api/referral/earnings", { credentials: CREDENTIALS_INCLUDE })
      if (r.status === 401) {
        await refreshAuthSession()
        r = await fetch("/api/referral/earnings", { credentials: CREDENTIALS_INCLUDE })
      }
      const d = (await r.json()) as { canEarn?: boolean }
      setCanEarnReferral(d?.canEarn ?? false)
    })().catch(() => setCanEarnReferral(null))
  }, [userId])

  /** Same `/api/wallet` balance as Live gifts/tips; sim is fallback for demo purchases only. */
  const apiReady =
    Boolean(userId) &&
    Boolean(apiWallet) &&
    !apiWallet!.loading &&
    typeof apiWallet!.balance === "number"
  const apiBalance = apiReady ? apiWallet!.balance! : null
  const simBalance = userId && walletSim ? walletSim.getCoins(userId) : null
  const balance: number | null = apiReady ? apiBalance : simBalance
  const ready =
    mounted &&
    Boolean(userId) &&
    Boolean(walletSim) &&
    apiWallet != null &&
    !apiWallet.loading

  const handlePurchase = (packId: CoinPackId) => {
    if (!userId || !walletSim) return
    setPurchasing(packId)
    try {
      const { ok } = walletSim.purchasePack(userId, packId)
      if (ok) {
        setModalOpen(false)
        void apiWallet?.refresh?.()
      }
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
        {COIN_PACK_ROWS.map((pkg) => (
          <button
            key={pkg.id}
            type="button"
            onClick={() => handlePurchase(pkg.id as CoinPackId)}
            disabled={purchasing !== null}
            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:bg-white/10 disabled:opacity-60 ts-focus-ring"
          >
            <span className="font-semibold text-white">₹{pkg.rupees.toLocaleString("en-IN")}</span>
            <span className="text-sm text-[var(--ts-accent)]">
              {formatStarCoinCountEnIn(pkg.coins)} {t("walletGuide.coinsLabel")}
              {pkg.bonusCoins > 0 ? (
                <span className="ml-1 text-[10px] font-normal text-emerald-400/90">+bonus</span>
              ) : null}
            </span>
          </button>
        ))}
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
        {typeof balance === "number" && ready ? formatStarCoinCountEnIn(balance) : "—"}{" "}
        {t("walletGuide.coinsLabel")}
      </p>
    </div>
  )

  return (
    <>
      <div ref={walletAnchorRef} className="relative z-[60] overflow-visible">
        <button
          type="button"
          disabled={!ready}
          onClick={() => {
            if (!ready) return
            dismissWalletHint()
            setModalOpen(true)
          }}
          className="inline-flex min-h-10 min-w-[9rem] items-center gap-2 rounded-[var(--ts-radius)] bg-white/5 px-3 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10 enabled:hover:bg-white/10 disabled:cursor-default disabled:opacity-90 ts-focus-ring"
          aria-label={t("walletGuide.walletBalanceAria")}
          title={t("walletGuide.starCoinsTitle")}
          aria-busy={!ready}
          aria-haspopup="dialog"
          data-expanded={modalOpen ? "true" : "false"}
        >
          <span className="text-[var(--ts-accent)]" aria-hidden>
            ⭐
          </span>
          <span className="inline-flex min-h-[1.25rem] min-w-[5.5rem] items-center tabular-nums">
            {!ready ? (
              <span className="h-4 w-full max-w-[5.5rem] rounded bg-white/15" aria-hidden />
            ) : typeof balance === "number" ? (
              `${formatStarCoinCountEnIn(balance)} ${t("walletGuide.coinsLabel")}`
            ) : (
              "—"
            )}
          </span>
        </button>
        <WalletHintBubble
          visible={ready && walletHintVisible}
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
        ready &&
        mounted &&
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
