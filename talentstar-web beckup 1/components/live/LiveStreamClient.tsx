"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import LivePlayer from "./LivePlayer"
import LiveChat from "./LiveChat"
import GiftPanel from "./GiftPanel"
import LiveGiftOverlay from "./LiveGiftOverlay"
import SportsMatchControls from "@/components/live/SportsMatchControls"
import LiveTeamTipPanel from "@/components/live/LiveTeamTipPanel"
import { useClientUserId } from "@/lib/useClientUserId"
import type { SportsMatchState } from "@/lib/liveStore"
import ContextualHelpModal from "@/components/help/ContextualHelpModal"
import { useContextualHelpState } from "@/components/help/useContextualHelp"
import { useI18n } from "@/components/providers/I18nProvider"

type RemoteGiftPayload = {
  event: { id: string; userId: string; giftId: string; amount: number; createdAt: string }
  gift: { id: string; name: string; emoji: string; coins: number }
  fromUserId: string
}

export default function LiveStreamClient({
  liveId,
  creatorId,
  creatorHandle,
  creatorDisplayName,
  title,
  category,
  viewerCount: initialViewerCount,
  isLive,
  sportsMatch: initialSportsMatch,
  broadcasterUserId,
  moderatorUserIds = [],
}: {
  liveId: string
  creatorId: string
  creatorHandle: string
  creatorDisplayName: string
  title: string
  category: string
  viewerCount: number
  isLive: boolean
  sportsMatch?: SportsMatchState | null
  broadcasterUserId?: string | null
  moderatorUserIds?: string[]
}) {
  const { userId, ready } = useClientUserId()
  const { t } = useI18n()
  const joinedRef = useRef(false)
  const { seen: liveContextSeen, loaded: liveContextLoaded, markSeen: markLiveContextSeen } =
    useContextualHelpState(userId, "live_join")
  const [showLiveContext, setShowLiveContext] = useState(false)

  const [viewerCount, setViewerCount] = useState(initialViewerCount)
  const [remoteGift, setRemoteGift] = useState<{
    eventId: string
    gift: RemoteGiftPayload["gift"]
    fromUserId: string
    amount: number
  } | null>(null)
  const [overlayGift, setOverlayGift] = useState<{
    key: string
    emoji: string
    name: string
    coins: number
    fromLabel: string
  } | null>(null)

  const [sports, setSports] = useState<SportsMatchState | null>(initialSportsMatch ?? null)
  useEffect(() => {
    setSports(initialSportsMatch ?? null)
  }, [initialSportsMatch])

  useEffect(() => {
    setViewerCount(initialViewerCount)
  }, [initialViewerCount])

  const isModerator = Boolean(
    userId &&
      ((broadcasterUserId && userId === broadcasterUserId) ||
        (moderatorUserIds?.length && moderatorUserIds.includes(userId))),
  )

  const refreshSports = useCallback(async () => {
    if (!liveId) return
    try {
      const res = await fetch(`/api/live/${encodeURIComponent(liveId)}`)
      if (!res.ok) return
      const data = (await res.json()) as {
        session?: { sportsMatch?: SportsMatchState | null }
      }
      if (data.session?.sportsMatch) setSports(data.session.sportsMatch)
    } catch {
      // ignore
    }
  }, [liveId])

  useEffect(() => {
    if (!liveId) return
    void refreshSports()
    const id = window.setInterval(() => void refreshSports(), 2000)
    return () => window.clearInterval(id)
  }, [liveId, refreshSports])

  const canControlSports =
    Boolean(ready && userId && broadcasterUserId && userId === broadcasterUserId && sports) && isLive

  useEffect(() => {
    if (!userId || !liveId || !isLive) return
    if (joinedRef.current) return
    joinedRef.current = true
    fetch("/api/live/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, liveId }),
    }).catch(() => {})

    return () => {
      fetch("/api/live/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, liveId }),
      }).catch(() => {})
    }
  }, [userId, liveId, isLive])

  useEffect(() => {
    if (!userId || !isLive || !liveContextLoaded || liveContextSeen) return
    const timer = setTimeout(() => setShowLiveContext(true), 1000)
    return () => clearTimeout(timer)
  }, [userId, isLive, liveContextLoaded, liveContextSeen])

  const clearGiftOverlay = useCallback(() => setOverlayGift(null), [])

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <LivePlayer
          title={title}
          creatorDisplayName={creatorDisplayName}
          creatorHandle={creatorHandle}
          viewerCount={viewerCount}
          isLive={isLive}
          liveId={liveId}
          sportsMatch={sports}
        />
        {canControlSports && sports ? (
          <SportsMatchControls
            liveId={liveId}
            userId={userId}
            ready={ready}
            match={sports}
            onUpdated={(m) => setSports(m)}
          />
        ) : null}
        {sports && isLive ? (
          <LiveTeamTipPanel
            liveId={liveId}
            homeLabel={sports.homeTeamName}
            awayLabel={sports.awayTeamName}
            onTipped={() => void refreshSports()}
          />
        ) : null}
        <GiftPanel
          liveId={liveId}
          creatorId={creatorId}
          userId={userId}
          remoteGift={remoteGift}
          onGiftSent={() => {}}
        />
      </div>
      <div className="xl:min-h-[600px]">
        <LiveChat
          liveId={liveId}
          userId={userId}
          isLive={isLive}
          isModerator={isModerator}
          onViewerCount={setViewerCount}
          onRemoteGift={(p: RemoteGiftPayload) => {
            if (userId && p.fromUserId === userId) return
            setRemoteGift({
              eventId: p.event.id,
              gift: p.gift,
              fromUserId: p.fromUserId,
              amount: p.gift.coins,
            })
            setOverlayGift({
              key: p.event.id,
              emoji: p.gift.emoji,
              name: p.gift.name,
              coins: p.gift.coins,
              fromLabel: `@${p.fromUserId.slice(0, 10)}…`,
            })
          }}
        />
      </div>

      <LiveGiftOverlay
        payload={
          overlayGift
            ? {
                emoji: overlayGift.emoji,
                name: overlayGift.name,
                coins: overlayGift.coins,
                fromLabel: overlayGift.fromLabel,
                key: overlayGift.key,
              }
            : null
        }
        onDone={clearGiftOverlay}
      />

      <ContextualHelpModal
        open={showLiveContext}
        title={t("contextualHelp.liveJoin.title")}
        body={t("contextualHelp.liveJoin.body")}
        onDismiss={() => {
          markLiveContextSeen()
          setShowLiveContext(false)
        }}
      />
    </div>
  )
}
