"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { motion } from "framer-motion"
import RippleButton from "@/components/ui/RippleButton"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletSimOptional } from "@/components/wallet/WalletSimProvider"
import { useI18n } from "@/components/providers/I18nProvider"
import ContextualHelpModal from "@/components/help/ContextualHelpModal"
import { useContextualHelpState } from "@/components/help/useContextualHelp"
import { createClientId } from "@/lib/clientId"
import { MIN_TIP_COINS, TIP_GIFT_PRESETS, type TipGiftId } from "@/lib/tipGifts"
import { dispatchTipSentAnimation } from "@/components/tip/TipVideoGiftOverlay"

export default function TipButton({
  toUserId,
  videoId,
  creatorHandle,
  disabled: disabledProp,
  label,
  variant = "pill",
}: {
  toUserId: string
  videoId?: string
  creatorHandle?: string
  disabled?: boolean
  label?: string
  /** `rail` = TikTok-style vertical icon next to like/comment (Shorts). */
  variant?: "pill" | "rail"
}) {
  const userId = useAnonUserId()
  const walletSim = useWalletSimOptional()
  const { t } = useI18n()
  const [modalOpen, setModalOpen] = useState(false)
  const [customAmount, setCustomAmount] = useState("")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedGiftId, setSelectedGiftId] = useState<TipGiftId>("heart")
  const [showTipContext, setShowTipContext] = useState(false)
  const [portalReady, setPortalReady] = useState(false)
  const [railPop, setRailPop] = useState(false)
  const { seen: tipContextSeen, loaded: tipContextLoaded, markSeen: markTipContextSeen } =
    useContextualHelpState(userId, "tip_send")
  const tipSeenRef = useRef(false)
  useEffect(() => {
    tipSeenRef.current = tipContextSeen
  }, [tipContextSeen])
  useEffect(() => {
    setPortalReady(typeof document !== "undefined" && Boolean(document.body))
  }, [])

  const balance = walletSim && userId ? walletSim.getCoins(userId) : null
  const canTip = typeof balance === "number" && balance >= MIN_TIP_COINS

  const handleGift = useCallback(
    async (amount: number, giftIdForAnim?: TipGiftId) => {
      if (!userId || amount < MIN_TIP_COINS) return
      if (!walletSim) {
        setError("Wallet not ready")
        return
      }
      setLoading(true)
      setError(null)
      try {
        const gid = giftIdForAnim ?? selectedGiftId
        void createClientId("gift") // reserved for future backend sync

        const res = walletSim.handleTip({
          viewerId: userId,
          creatorId: toUserId,
          amountCoins: amount,
          videoId: videoId ?? null,
        })
        if (!res.ok) {
          setError("Not enough coins")
          return
        }
        setSuccess(true)
        setError(null)
        setCustomAmount("")
        if (variant === "rail") {
          setRailPop(true)
          window.setTimeout(() => setRailPop(false), 550)
        }
        if (videoId) {
          dispatchTipSentAnimation({ videoId, creatorId: toUserId, amount, giftId: gid })
        }
        const delay = 1200
        const showHelpAfter = tipContextLoaded && !tipSeenRef.current
        setTimeout(() => {
          setModalOpen(false)
          setSuccess(false)
          if (showHelpAfter) setTimeout(() => setShowTipContext(true), 400)
        }, delay)
      } catch {
        setError("Gift failed")
      } finally {
        setLoading(false)
      }
    },
    [userId, walletSim, toUserId, videoId, tipContextLoaded, selectedGiftId, variant],
  )

  const handleConfirm = useCallback(() => {
    const custom = Math.floor(Number(customAmount) || 0)
    if (custom >= MIN_TIP_COINS) {
      void handleGift(custom, "heart")
    } else {
      setError(`Minimum gift is ${MIN_TIP_COINS} coins`)
    }
  }, [customAmount, handleGift])

  if (!walletSim || !userId) return null

  const openModal = () => {
    if (loading) return
    setModalOpen(true)
  }

  const railTitle =
    typeof balance === "number" && balance < MIN_TIP_COINS
      ? `Need ${MIN_TIP_COINS}+ coins to gift`
      : "Send gift"

  return (
    <>
      {variant === "rail" ? (
        <button
          type="button"
          onClick={openModal}
          disabled={disabledProp || loading || !canTip}
          className={[
            "ts-glow-hover flex flex-col items-center gap-1 rounded-2xl px-2 py-2 text-white/85 transition hover:bg-white/5 ts-focus-ring",
            canTip && !disabledProp ? "bg-white/5 ring-1 ring-white/10" : "",
            !canTip || disabledProp ? "opacity-55" : "",
          ].join(" ")}
          aria-label="Send gift"
          title={railTitle}
        >
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-black/35 ring-1 ring-white/10">
            <motion.span
              className="text-[20px] leading-none"
              animate={
                railPop
                  ? { scale: [1, 1.35, 1], rotate: [0, -8, 8, 0] }
                  : { scale: 1, rotate: 0 }
              }
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              🎁
            </motion.span>
          </div>
          <div className="text-[11px] font-semibold text-white/85">Gift</div>
        </button>
      ) : (
        <RippleButton
          onClick={openModal}
          disabled={disabledProp || loading || !canTip}
          className="ts-glow-hover inline-flex items-center gap-2 rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10 disabled:opacity-60 ts-focus-ring"
          aria-label="Tip creator"
          title="Tip creator with Star Coins"
        >
          <span className="text-[var(--ts-accent)]">⭐</span>
          {label ?? "Send Gift"}
        </RippleButton>
      )}

      {modalOpen && portalReady && typeof document !== "undefined" && document.body
        ? createPortal(
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 p-5 backdrop-blur-sm"
              onClick={() => !loading && setModalOpen(false)}
              aria-modal="true"
              role="dialog"
            >
              <div
                className="w-full max-w-[500px] max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[var(--ts-bg)] p-5 shadow-2xl overscroll-contain"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-bold text-white">
                    Send Gift {creatorHandle ? `to @${creatorHandle}` : ""}
                  </h2>
                  <button
                    onClick={() => !loading && setModalOpen(false)}
                    className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-50"
                    aria-label="Close"
                    disabled={loading}
                  >
                    ✕
                  </button>
                </div>

                {success ? (
                  <div className="relative flex flex-col items-center gap-3 overflow-visible py-6">
                    <motion.span
                      className="text-5xl"
                      initial={{ scale: 0.85, opacity: 0.85 }}
                      animate={{ scale: [0.85, 1.15, 1], opacity: 1 }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    >
                      ⭐
                    </motion.span>
                    <p className="text-center text-sm font-semibold text-[var(--ts-accent)]">
                      You supported this creator
                    </p>
                  </div>
                ) : (
              <>
                <p className="mb-3 text-sm text-white/70">Pick a gift or enter a custom amount · min {MIN_TIP_COINS}</p>

                <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {TIP_GIFT_PRESETS.map((g) => {
                    const active = selectedGiftId === g.id
                    const can = typeof balance === "number" && balance >= g.amount
                    return (
                      <button
                        key={g.id}
                        type="button"
                        disabled={loading || !can}
                        onClick={() => {
                          setSelectedGiftId(g.id)
                          void handleGift(g.amount, g.id)
                        }}
                        className={[
                          "flex min-w-[4.5rem] shrink-0 flex-col items-center gap-1 rounded-2xl border px-2 py-2 text-xs font-semibold transition ts-focus-ring",
                          active
                            ? "border-[var(--ts-accent)] bg-[var(--ts-accent)]/15 text-white"
                            : "border-white/10 bg-white/5 text-white/85 hover:bg-white/10",
                          !can ? "opacity-40" : "",
                        ].join(" ")}
                      >
                        <span className="text-xl leading-none">{g.emoji}</span>
                        <span className="text-[10px] text-white/70">{g.label}</span>
                        <span className="text-[11px] text-[var(--ts-accent)]">⭐{g.amount.toLocaleString()}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex gap-2">
                  <input
                    type="number"
                    min={MIN_TIP_COINS}
                    placeholder="Custom amount"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    disabled={loading}
                    className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-[var(--ts-accent)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--ts-accent)]/20"
                  />
                  <RippleButton
                    onClick={handleConfirm}
                    disabled={loading || !customAmount}
                    className="rounded-xl bg-[var(--ts-accent)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ts-focus-ring"
                  >
                    Send
                  </RippleButton>
                </div>
                {error && (
                  <p className="mt-3 text-sm text-amber-400">{error}</p>
                )}
                <p className="mt-3 text-xs text-white/50">
                  Balance: {typeof balance === "number" ? balance.toLocaleString() : "—"} coins
                </p>
              </>
            )}
              </div>
            </div>,
            document.body,
          )
        : null}
      <ContextualHelpModal
        open={showTipContext}
        title={t("contextualHelp.tipSend.title")}
        body={t("contextualHelp.tipSend.body")}
        onDismiss={() => {
          markTipContextSeen()
          setShowTipContext(false)
        }}
      />

    </>
  )
}
