"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useAuthOptional } from "@/components/providers/AuthProvider"
import { useCallback, useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { createLocalTracks, Room, RoomEvent, type LocalTrack } from "livekit-client"
import { getLiveKitClientWsUrl } from "@/lib/livekitPublicUrl"
import useAnonUserId from "@/lib/useAnonUserId"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"

type Phase = "idle" | "connecting" | "live" | "error"

function sanitizeRoomSegment(s: string) {
  return s.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80)
}

export default function GoLiveButton() {
  const pathname = usePathname()
  const auth = useAuthOptional()
  const userId = useAnonUserId()
  const loginHref = `/login?redirect=${encodeURIComponent(pathname || "/live")}`

  /** Container for LiveKit `attach()` — must be mounted before tracks attach (see connecting phase + flushSync). */
  const previewContainerRef = useRef<HTMLDivElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const roomRef = useRef<Room | null>(null)
  const tracksRef = useRef<LocalTrack[]>([])

  const [phase, setPhase] = useState<Phase>("idle")
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  /** Room id for audience link `/live/watch/[roomName]` */
  const [shareRoomName, setShareRoomName] = useState<string | null>(null)

  const livekitUrl = getLiveKitClientWsUrl()

  useEffect(() => {
    console.log("LiveKit URL:", process.env.NEXT_PUBLIC_LIVEKIT_URL)
  }, [])

  const teardown = useCallback(async () => {
    const room = roomRef.current
    roomRef.current = null
    if (room) {
      try {
        room.removeAllListeners()
        await room.disconnect()
      } catch {
        /* ignore */
      }
    }
    for (const t of tracksRef.current) {
      try {
        t.detach()
      } catch {
        /* ignore */
      }
      try {
        t.stop()
      } catch {
        /* ignore */
      }
    }
    tracksRef.current = []
    setShareRoomName(null)
    const preview = previewContainerRef.current
    if (preview) {
      preview.innerHTML = ""
    }
    const a = audioRef.current
    if (a) {
      a.srcObject = null
    }
  }, [])

  useEffect(() => {
    return () => {
      void teardown()
    }
  }, [teardown])

  const goLive = async () => {
    setErrorMsg(null)
    if (auth?.isLoading) return
    if (!userId) {
      setPhase("error")
      setErrorMsg("You need an active session to go live.")
      return
    }
    if (!livekitUrl) {
      setPhase("error")
      setErrorMsg(
        "Live streaming URL is missing. Add NEXT_PUBLIC_LIVEKIT_URL=wss://your-project.livekit.cloud to .env.local and restart the dev server. (A variable named LIVEKIT_URL without NEXT_PUBLIC_ is not available in the browser.)",
      )
      return
    }

    flushSync(() => {
      setPhase("connecting")
    })
    let room: Room | null = null
    try {
      const roomName = `ts_${sanitizeRoomSegment(userId)}_${Date.now()}`
      const res = await fetch("/api/live/token", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName, mode: "publish" }),
      })
      const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string }
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("SIGN_IN_REQUIRED")
        }
        throw new Error(data.error || "Could not get stream token")
      }
      if (!data.token) throw new Error("No token from server")

      room = new Room()
      roomRef.current = room

      room.on(RoomEvent.LocalTrackPublished, (pub) => {
        console.log("Track published:", pub.kind, { trackSid: pub.trackSid, source: pub.source })
      })

      await room.connect(livekitUrl, data.token, { autoSubscribe: true })

      const tracks = await createLocalTracks({ audio: true, video: true })
      tracksRef.current = tracks
      console.log("Local tracks:", tracks)

      for (const track of tracks) {
        await room.localParticipant.publishTrack(track)
      }

      const videoTrack = tracks.find((t) => t.kind === "video")
      const audioTrack = tracks.find((t) => t.kind === "audio")
      console.log("Video track:", videoTrack)
      console.log(
        "[Go Live] localParticipant track publications:",
        Array.from(room.localParticipant.trackPublications.values()).map((p) => ({
          kind: p.kind,
          trackSid: p.trackSid,
          muted: p.isMuted,
        })),
      )

      const previewEl = previewContainerRef.current
      if (videoTrack && previewEl) {
        const el = videoTrack.attach()
        previewEl.innerHTML = ""
        previewEl.appendChild(el)
        if (el instanceof HTMLVideoElement) {
          el.muted = true
          el.playsInline = true
          el.autoplay = true
          void el.play().catch(() => {})
        }
      } else if (!videoTrack) {
        throw new Error("No video track from camera")
      } else if (!previewEl) {
        throw new Error("Camera preview container is not ready. Try again.")
      }

      const ael = audioRef.current
      if (audioTrack && ael) {
        audioTrack.attach(ael)
        ael.muted = false
        void ael.play().catch(() => {})
      }

      setShareRoomName(roomName)
      setPhase("live")
    } catch (e) {
      await teardown()
      setPhase("error")
      const name = e && typeof e === "object" && "name" in e ? String((e as { name?: string }).name) : ""
      const msg = e instanceof Error ? e.message : String(e)
      if (msg === "SIGN_IN_REQUIRED" || msg.includes("401")) {
        setErrorMsg("Sign in to go live.")
      } else if (name === "NotAllowedError" || /permission/i.test(msg)) {
        setErrorMsg("Camera or microphone access was denied. Allow access in your browser settings.")
      } else if (name === "NotFoundError" || /DevicesNotFound/i.test(msg)) {
        setErrorMsg("No camera or microphone was found.")
      } else if (/token|jwt|unauthorized/i.test(msg)) {
        setErrorMsg("Could not authorize streaming. Try signing in again.")
      } else {
        setErrorMsg(msg || "Could not connect to the stream server.")
      }
    }
  }

  const stopLive = async () => {
    await teardown()
    setPhase("idle")
    setErrorMsg(null)
  }

  const authBusy = auth?.isLoading ?? true

  return (
    <div className="w-full max-w-md space-y-4">
      <audio ref={audioRef} className="hidden" playsInline aria-hidden />

      {phase === "connecting" || phase === "live" ? (
        <div className="space-y-3 text-left">
          {phase === "live" ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-red-600/90 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-lg shadow-red-900/40">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                </span>
                LIVE
              </span>
              <span className="text-sm font-medium text-white/70">Streaming…</span>
            </div>
          ) : (
            <p className="text-sm font-medium text-white/70">Connecting…</p>
          )}
          <div
            ref={previewContainerRef}
            className="relative aspect-video w-full min-h-[12rem] overflow-hidden rounded-2xl border border-white/10 bg-black/60 ring-1 ring-white/5 [&_video]:h-full [&_video]:w-full [&_video]:object-cover"
            aria-label="Your camera preview"
          />
          {phase === "live" ? (
            <>
              {shareRoomName ? (
                <p className="text-xs leading-relaxed text-white/55">
                  <span className="font-semibold text-white/70">Watch link: </span>
                  <Link
                    href={`/live/watch/${encodeURIComponent(shareRoomName)}`}
                    className="break-all text-fuchsia-300 underline-offset-2 hover:underline"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open in new tab
                  </Link>
                  <span className="mt-1 block font-mono text-[0.65rem] text-white/40">
                    /live/watch/{shareRoomName}
                  </span>
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => void stopLive()}
                className="w-full rounded-2xl border border-white/15 bg-white/5 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10 ts-focus-ring"
              >
                Stop streaming
              </button>
            </>
          ) : null}
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => void goLive()}
            disabled={authBusy}
            className="w-full max-w-xs rounded-2xl bg-gradient-to-r from-fuchsia-600 to-rose-600 px-6 py-3.5 text-sm font-bold text-white shadow-[0_16px_40px_-12px_rgba(236,72,153,0.55)] ring-1 ring-white/10 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45 ts-focus-ring"
          >
            Go Live
          </button>
          {authBusy ? (
            <p className="text-xs text-white/45">Loading your session…</p>
          ) : !userId ? (
            <p className="text-xs text-white/55">
              <Link href={loginHref} className="font-semibold text-fuchsia-300 underline-offset-2 hover:underline">
                Sign in
              </Link>{" "}
              to start your camera.
            </p>
          ) : !livekitUrl ? (
            <p className="max-w-[42ch] text-left text-xs leading-relaxed text-amber-200/85">
              Streaming is not configured: set{" "}
              <code className="rounded bg-white/10 px-1 py-0.5 text-[0.65rem] text-white/90">
                NEXT_PUBLIC_LIVEKIT_URL
              </code>{" "}
              in <code className="rounded bg-white/10 px-1 py-0.5 text-[0.65rem]">.env.local</code> (use{" "}
              <code className="rounded bg-white/10 px-1 py-0.5 text-[0.65rem]">wss://</code> for production), then
              restart <code className="rounded bg-white/10 px-1 py-0.5 text-[0.65rem]">npm run dev</code>.
            </p>
          ) : null}
        </>
      )}

      {phase === "error" && errorMsg ? (
        <div
          className="rounded-2xl border border-rose-500/30 bg-rose-950/50 px-4 py-3 text-left text-sm text-rose-100/95"
          role="alert"
        >
          <p>{errorMsg}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPhase("idle")
                setErrorMsg(null)
              }}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
            >
              Try again
            </button>
            {errorMsg.includes("Sign in") || errorMsg.includes("session") ? (
              <Link
                href={loginHref}
                className="rounded-lg bg-fuchsia-600/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-fuchsia-500"
              >
                Sign in
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
