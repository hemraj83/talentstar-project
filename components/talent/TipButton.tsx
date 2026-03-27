"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { motion } from "framer-motion"
import RippleButton from "@/components/ui/RippleButton"
import useAnonUserId from "@/lib/useAnonUserId"
import { useWalletOptional } from "@/components/providers/WalletProvider"
import { useI18n } from "@/components/providers/I18nProvider"
import ContextualHelpModal from "@/components/help/ContextualHelpModal"
import { useContextualHelpState } from "@/components/help/useContextualHelp"
import { bootstrapAuthSession, CREDENTIALS_INCLUDE } from "@/lib/sessionClient"
import { createClientId } from "@/lib/clientId"
import { TIP_GIFT_PRESETS, type TipGiftId } from "@/lib/tipGifts"
import { dispatchTipSentAnimation } from "@/components/tip/TipVideoGiftOverlay"

const MIN_TIP = 100

export default function TipButton({
  toUserId,
  videoId,
  creatorHandle,
  disabled: disabledProp,
  label,
}: {
  toUserId: string
  videoId?: string
  creatorHandle?: string
  disabled?: boolean
  label?: string
}) {
  const userId = useAnonUserId()
  const wallet = useWalletOptional()
  const { t } = useI18n()
  const [modalOpen, setModalOpen] = useState(false)
  const [customAmount, setCustomAmount] = useState("")
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [celebrationFirstTip, setCelebrationFirstTip] = useState(false)
  const [selectedGiftId, setSelectedGiftId] = useState<TipGiftId>("spark")
  const [streakReward, setStreakReward] = useState<{ streak: number; bonus: number } | null>(null)
  const [showTipContext, setShowTipContext] = useState(false)
  const { seen: tipContextSeen, loaded: tipContextLoaded, markSeen: markTipContextSeen } =
    useContextualHelpState(userId, "tip_send")
  const tipSeenRef = useRef(false)
  useEffect(() => {
    tipSeenRef.current = tipContextSeen
  }, [tipContextSeen])

  const balance = wallet?.balance ?? null
  const canTip = typeof balance === "number" && balance >= MIN_TIP

  const handleTip = useCallback(
    async (amount: number, giftIdForAnim?: TipGiftId) => {
      if (!userId || !wallet || amount < MIN_TIP) return
      setLoading(true)
      setError(null)
      wallet.optimisticDeduct(amount)
      try {
        await bootstrapAuthSession(userId)
        const idempotencyKey = createClientId("tip")
        const gid = giftIdForAnim ?? selectedGiftId
        const res = await fetch("/api/coin/tip", {
          method: "POST",
          credentials: CREDENTIALS_INCLUDE,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            toUserId,
            videoId: videoId ?? null,
            amount,
            idempotencyKey,
            giftId: gid,
          }),
        })
        const data = (await res.json()) as {
          success?: boolean
          newBalance?: number
          error?: string
          isFirstTip?: boolean
          streakBonusCoins?: number
          tipStreak?: number
        }
        if (!res.ok) {
          wallet.revertDeduct(amount)
          setError(data.error ?? "Tip failed")
          return
        }
        if (data.success) {
          void wallet.refresh()
          setCelebrationFirstTip(Boolean(data.isFirstTip))
          if (typeof data.streakBonusCoins === "number" && data.streakBonusCoins > 0) {
            setStreakReward({
              streak: typeof data.tipStreak === "number" ? data.tipStreak : 0,
              bonus: data.streakBonusCoins,
            })
          } else {
            setStreakReward(null)
          }
          setSuccess(true)
          setError(null)
          setCustomAmount("")
          if (videoId) {
            dispatchTipSentAnimation({
              videoId,
              creatorId: toUserId,
              amount,
              giftId: gid,
            })
          }
          const delay = data.isFirstTip ? 2200 : 1200
          const showHelpAfter =
            tipContextLoaded && !tipSeenRef.current
          setTimeout(() => {
            setModalOpen(false)
            setSuccess(false)
            setCelebrationFirstTip(false)
            setStreakReward(null)
            if (showHelpAfter) {
              setTimeout(() => setShowTipContext(true), 400)
            }
          }, delay)
        } else {
          wallet.revertDeduct(amount)
        }
      } catch {
        wallet.revertDeduct(amount)
        setError("Tip failed")
      } finally {
        setLoading(false)
      }
    },
    [userId, wallet, toUserId, videoId, tipContextLoaded, selectedGiftId],
  )

  const handleConfirm = useCallback(() => {
    const custom = Math.floor(Number(customAmount) || 0)
    if (custom >= MIN_TIP) {
      void handleTip(custom, "spark")
    } else {
      setError(`Minimum tip is ${MIN_TIP} coins`)
    }
  }, [customAmount, handleTip])

  if (!wallet || !userId) return null

  return (
    <>
      <RippleButton
        onClick={() => setModalOpen(true)}
        disabled={disabledProp || !canTip}
        className="ts-glow-hover inline-flex items-center gap-2 rounded-xl bg-white/5 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/10 transition hover:bg-white/10 disabled:opacity-60 ts-focus-ring"
        aria-label="Tip creator"
        title="Tip creator with Star Coins"
      >
        <span className="text-[var(--ts-accent)]">⭐</span>
        {label ?? "Tip"}
      </RippleButton>

      {modalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => !loading && setModalOpen(false)}
          aria-modal="true"
          role="dialog"
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-[var(--ts-bg)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Tip {creatorHandle ? `@${creatorHandle}` : "creator"}</h2>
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
                <div className="relative flex h-28 w-full items-center justify-center">
                  {Array.from({ length: 10 }).map((_, i) => {
                    const spread = ((i * 17) % 11) - 5
                    const rise = 55 + (i % 4) * 12
                    return (
                      <motion.span
                        key={i}
                        className="absolute text-xl"
                        aria-hidden
                        initial={{ opacity: 0, scale: 0.4, y: 12, x: spread * 6 }}
                        animate={{
                          opacity: [0, 1, 1, 0],
                          y: [12, -rise * 0.35, -rise],
                          x: [spread * 6, spread * 10, spread * 14],
                          scale: [0.4, 1.15, 0.95],
                          rotate: [0, spread * 3, spread * 5],
                        }}
                        transition={{
                          duration: 1.05,
                          delay: i * 0.04,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      >
                        ⭐
                      </motion.span>
                    )
                  })}
                  <motion.span
                    className="relative z-[1] text-5xl"
                    initial={{ scale: 0.75, opacity: 0.85 }}
                    animate={{ scale: [0.75, 1.2, 1], opacity: 1 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  >
                    ⭐
                  </motion.span>
                </div>
                <p className="text-center text-sm font-semibold text-[var(--ts-accent)]">
                  {celebrationFirstTip
                    ? t("onboarding.firstTipHeadline")
                    : t("onboarding.tipDefaultHeadline")}
                </p>
                <p className="text-xs text-white/60">
                  {celebrationFirstTip ? t("onboarding.firstTipSub") : t("onboarding.tipDefaultSub")}
                </p>
                {streakReward ? (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-center text-xs text-emerald-100">
                    <span className="font-bold">Streak day {streakReward.streak}</span>
                    <span className="text-white/80">
                      {" "}
                      — bonus +⭐{streakReward.bonus.toLocaleString()} added to your wallet
                    </span>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <p className="mb-3 text-sm text-white/70">Pick a gift or enter a custom amount · min {MIN_TIP}</p>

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
                          void handleTip(g.amount, g.id)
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
                    min={MIN_TIP}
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
        </div>
      )}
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
