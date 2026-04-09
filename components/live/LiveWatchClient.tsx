"use client"

import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client"
import { getLiveKitClientWsUrl } from "@/lib/livekitPublicUrl"
import { CREDENTIALS_INCLUDE } from "@/lib/sessionClient"

type Status = "idle" | "connecting" | "watching" | "error" | "ended"

type Props = {
  roomName: string
}

const DBG = "[LiveKit viewer]"

/**
 * Audience client: subscribe-only token, no local tracks, remote video/audio via TrackSubscribed.
 */
export default function LiveWatchClient({ roomName }: Props) {
  const videoContainerRef = useRef<HTMLDivElement>(null)
  const audioContainerRef = useRef<HTMLDivElement>(null)
  const roomRef = useRef<Room | null>(null)
  /** Cleared on disconnect so delayed debug timers never fire after teardown */
  const debugTimeoutIdsRef = useRef<ReturnType<typeof setTimeout>[]>([])
  /** True once viewer has attached a remote video element (avoids false "no video" diagnostics). */
  const remoteVideoAttachedRef = useRef(false)

  const [status, setStatus] = useState<Status>("idle")
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [broadcasterLabel, setBroadcasterLabel] = useState<string | null>(null)

  const disconnect = useCallback(async () => {
    for (const id of debugTimeoutIdsRef.current) {
      clearTimeout(id)
    }
    debugTimeoutIdsRef.current = []
    remoteVideoAttachedRef.current = false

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
    const v = videoContainerRef.current
    if (v) v.innerHTML = ""
    const a = audioContainerRef.current
    if (a) a.innerHTML = ""
    setBroadcasterLabel(null)
  }, [])

  useEffect(() => {
    return () => {
      void disconnect()
    }
  }, [disconnect])

  const attachRemoteVideo = useCallback((track: RemoteTrack, participant: RemoteParticipant, source: string) => {
    if (track.kind !== Track.Kind.Video) return

    const name =
      typeof participant.name === "string" && participant.name.trim()
        ? participant.name.trim()
        : participant.identity
    setBroadcasterLabel((prev) => prev ?? name)

    const container =
      videoContainerRef.current ?? (typeof document !== "undefined" ? document.getElementById("video-container") : null)

    console.log(DBG, "STEP 4 — attachRemoteVideo", {
      source,
      trackKind: track.kind,
      participantIdentity: participant.identity,
      containerFound: Boolean(container),
      containerId: container?.id ?? null,
    })

    if (!container) {
      console.warn(DBG, "attachRemoteVideo: no #video-container")
      return
    }

    container.innerHTML = ""
    const element = track.attach()
    console.log(DBG, "STEP 4 — Video element created:", element)

    element.style.width = "100%"
    element.style.height = "100%"
    element.style.objectFit = "cover"
    container.appendChild(element)
    remoteVideoAttachedRef.current = true
    console.log(DBG, "STEP 4 — Appended to container; container.childNodes.length:", container.childNodes.length)

    if (element instanceof HTMLVideoElement) {
      element.muted = false
      element.playsInline = true
      element.autoplay = true
      void element.play().catch((err) => {
        console.warn(DBG, "STEP 4 — video.play() rejected:", err)
      })
    }
  }, [])

  const attachRemoteAudio = useCallback((track: RemoteTrack) => {
    if (track.kind !== Track.Kind.Audio) return
    const container = audioContainerRef.current
    if (!container) return
    const el = track.attach()
    el.autoplay = true
    el.setAttribute("playsinline", "")
    container.appendChild(el)
    void el.play().catch(() => {})
  }, [])

  const sweepExistingRemoteTracks = useCallback(
    (room: Room, source: string) => {
      console.log(DBG, "sweepExistingRemoteTracks", { source, remoteParticipantCount: room.remoteParticipants.size })
      room.remoteParticipants.forEach((participant) => {
        participant.trackPublications.forEach((publication) => {
          const t = publication.track
          console.log(DBG, "sweep publication", {
            participant: participant.identity,
            pubKind: publication.kind,
            hasTrack: Boolean(t),
            isSubscribed: publication.isSubscribed,
          })
          if (!t) return
          if (t.kind === Track.Kind.Video) {
            attachRemoteVideo(t, participant, `${source}/sweep`)
          } else if (t.kind === Track.Kind.Audio) {
            attachRemoteAudio(t)
          }
        })
      })
    },
    [attachRemoteAudio, attachRemoteVideo],
  )

  const onTrackSubscribed = useCallback(
    (track: RemoteTrack, _publication: RemoteTrackPublication, participant: RemoteParticipant) => {
      console.log("TrackSubscribed:", {
        kind: track.kind,
        participant: participant.identity,
      })
      if (track.kind === Track.Kind.Video) {
        attachRemoteVideo(track, participant, "TrackSubscribed")
      } else if (track.kind === Track.Kind.Audio) {
        attachRemoteAudio(track)
      }
    },
    [attachRemoteAudio, attachRemoteVideo],
  )

  const onTrackUnsubscribed = useCallback((track: RemoteTrack) => {
    try {
      track.detach()
    } catch {
      /* ignore */
    }
  }, [])

  /** CASE 1 / 2 / 3 diagnostics: who is in the room and publication state. */
  const logParticipantDebugAB = useCallback((room: Room) => {
    console.log("STEP A: participants count", room.remoteParticipants.size)
    room.remoteParticipants.forEach((p) => {
      console.log("Participant:", {
        identity: p.identity,
        tracks: p.trackPublications.size,
      })
      p.trackPublications.forEach((pub) => {
        console.log("Track pub:", {
          kind: pub.kind,
          isSubscribed: pub.isSubscribed,
          hasTrack: !!pub.track,
        })
      })
    })
  }, [])

  /**
   * CASE 2 fix: request subscription on every remote publication (audio + video).
   * CASE 3 fix: if `pub.track` already exists, attach immediately (missed TrackSubscribed).
   */
  const subscribeAllPublicationsAndAttachIfReady = useCallback(
    (room: Room, scope: string) => {
      console.log(DBG, "subscribeAllPublicationsAndAttachIfReady", scope)
      room.remoteParticipants.forEach((participant) => {
        participant.trackPublications.forEach((pub) => {
          pub.setSubscribed(true)
          const t = pub.track
          if (t && pub.kind === Track.Kind.Video) {
            attachRemoteVideo(t, participant, `${scope}/video`)
          } else if (t && pub.kind === Track.Kind.Audio) {
            attachRemoteAudio(t)
          }
        })
      })
    },
    [attachRemoteAudio, attachRemoteVideo],
  )

  /** Same ref as `subscribeAllPublicationsAndAttachIfReady` — keeps older name for clarity / stale bundles. */
  const forceSubscribeRemoteVideoPublications = subscribeAllPublicationsAndAttachIfReady

  const connect = useCallback(async () => {
    setErrorMsg(null)
    const livekitUrl = getLiveKitClientWsUrl()
    if (!livekitUrl) {
      setStatus("error")
      setErrorMsg("LiveKit is not configured (NEXT_PUBLIC_LIVEKIT_URL).")
      return
    }

    await disconnect()
    remoteVideoAttachedRef.current = false
    setStatus("connecting")

    try {
      const res = await fetch("/api/live/token", {
        method: "POST",
        credentials: CREDENTIALS_INCLUDE,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName, mode: "subscribe" }),
      })
      const data = (await res.json().catch(() => ({}))) as { token?: string; error?: string }
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("SIGN_IN_REQUIRED")
        }
        throw new Error(data.error || "Could not join stream")
      }
      if (!data.token) throw new Error("No token from server")

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      })
      roomRef.current = room

      room.on(RoomEvent.TrackPublished, (publication, participant) => {
        console.log("Track published:", publication.kind, { participant: participant.identity })
        publication.setSubscribed(true)
      })

      room.on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
        console.log(DBG, "STEP 3 — Participant connected:", participant.identity)
        participant.trackPublications.forEach((pub) => {
          console.log(DBG, "STEP 3 — Track publication:", pub.kind, "track:", pub.track ?? null, {
            isSubscribed: pub.isSubscribed,
            trackSid: pub.trackSid,
          })
          pub.setSubscribed(true)
        })
      })

      room.on(RoomEvent.TrackSubscribed, onTrackSubscribed)
      room.on(RoomEvent.TrackUnsubscribed, onTrackUnsubscribed)
      room.on(RoomEvent.Disconnected, () => {
        setStatus((s) => (s === "watching" ? "ended" : s))
      })

      await room.connect(livekitUrl, data.token, { autoSubscribe: true })

      console.log(DBG, "STEP 1 — Connected to room:", room.name)

      logParticipantDebugAB(room)
      forceSubscribeRemoteVideoPublications(room, "immediately-after-connect")

      try {
        await room.startAudio()
      } catch (err) {
        console.warn(DBG, "room.startAudio() failed (playback may stay muted until user gesture):", err)
      }

      const t1 = setTimeout(() => {
        if (roomRef.current !== room) return
        console.log(DBG, "STEP 2 (t+1000ms) — re-log participants + pubs")
        logParticipantDebugAB(room)
        forceSubscribeRemoteVideoPublications(room, "t+1000ms")
      }, 1000)
      debugTimeoutIdsRef.current.push(t1)

      queueMicrotask(() => {
        logParticipantDebugAB(room)
        forceSubscribeRemoteVideoPublications(room, "queueMicrotask-after-connect")
        sweepExistingRemoteTracks(room, "post-connect+microtask")
      })

      const t2 = setTimeout(() => {
        if (roomRef.current !== room) return
        console.log(DBG, "STEP 5 — FORCED CHECK (t+2000ms) starting")
        forceSubscribeRemoteVideoPublications(room, "t+2000ms-before-scan")
        let sawVideoPublication = false
        let sawVideoTrack = false
        room.remoteParticipants.forEach((participant) => {
          participant.trackPublications.forEach((pub) => {
            if (pub.kind === Track.Kind.Video) {
              sawVideoPublication = true
            }
            if (pub.track) {
              console.log(DBG, "STEP 5 — FORCED TRACK FOUND:", pub.kind, {
                participant: participant.identity,
                trackKind: pub.track.kind,
              })
              if (pub.track.kind === Track.Kind.Video) {
                sawVideoTrack = true
                const el = pub.track.attach()
                const container = document.getElementById("video-container")
                console.log(DBG, "STEP 5 — forced video element:", el, "container:", container)
                if (container) {
                  container.innerHTML = ""
                  el.style.width = "100%"
                  el.style.height = "100%"
                  el.style.objectFit = "cover"
                  container.appendChild(el)
                  remoteVideoAttachedRef.current = true
                  if (el instanceof HTMLVideoElement) {
                    el.muted = false
                    el.playsInline = true
                    el.autoplay = true
                    void el.play().catch((err) => {
                      console.warn(DBG, "STEP 5 — forced play() rejected:", err)
                    })
                  }
                }
              }
            } else {
              console.log(DBG, "STEP 5 — Track NOT available yet:", pub.kind, {
                participant: participant.identity,
                isSubscribed: pub.isSubscribed,
              })
            }
          })
        })

        // Use console.warn so Next.js dev overlay does not treat diagnostics as an app error.
        if (remoteVideoAttachedRef.current) {
          console.log(DBG, "STEP 6 — Remote video already attached; skipping no-video diagnostic.")
          return
        }
        if (!sawVideoPublication) {
          console.warn(DBG, "NO VIDEO TRACK RECEIVED — no video publication on remote participants (wrong room or host not publishing).")
        } else if (!sawVideoTrack) {
          console.warn(
            DBG,
            "NO VIDEO TRACK RECEIVED — video publication exists but RemoteTrack not ready yet at t+2s (subscription still pending?).",
          )
        }
      }, 2000)
      debugTimeoutIdsRef.current.push(t2)

      const t3 = setTimeout(() => {
        if (roomRef.current !== room) return
        if (remoteVideoAttachedRef.current) return
        forceSubscribeRemoteVideoPublications(room, "t+5000ms-late-subscribe")
        sweepExistingRemoteTracks(room, "t+5000ms-sweep")
        room.remoteParticipants.forEach((participant) => {
          participant.trackPublications.forEach((pub) => {
            const remoteTrack = pub.track
            if (pub.kind === Track.Kind.Video && remoteTrack) {
              const container = document.getElementById("video-container")
              if (container && !remoteVideoAttachedRef.current) {
                const el = remoteTrack.attach()
                container.innerHTML = ""
                el.style.width = "100%"
                el.style.height = "100%"
                el.style.objectFit = "cover"
                container.appendChild(el)
                remoteVideoAttachedRef.current = true
                if (el instanceof HTMLVideoElement) {
                  el.muted = false
                  el.playsInline = true
                  el.autoplay = true
                  void el.play().catch(() => {})
                }
              }
            }
          })
        })
        if (!remoteVideoAttachedRef.current) {
          console.warn(
            DBG,
            "NO VIDEO TRACK RECEIVED — still no attached video after 5s. Confirm broadcaster is live in the same room name.",
          )
        }
      }, 5000)
      debugTimeoutIdsRef.current.push(t3)

      setStatus("watching")
    } catch (e) {
      await disconnect()
      setStatus("error")
      const msg = e instanceof Error ? e.message : String(e)
      if (msg === "SIGN_IN_REQUIRED" || msg.includes("401")) {
        setErrorMsg("Sign in to watch this stream.")
      } else {
        setErrorMsg(msg || "Could not connect.")
      }
    }
  }, [
    disconnect,
    forceSubscribeRemoteVideoPublications,
    logParticipantDebugAB,
    onTrackSubscribed,
    onTrackUnsubscribed,
    roomName,
    sweepExistingRemoteTracks,
  ])

  useEffect(() => {
    void connect()
  }, [connect])

  return (
    <div className="w-full max-w-3xl space-y-4">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/60 ring-1 ring-white/5">
        <div
          id="video-container"
          ref={videoContainerRef}
          className="relative w-full bg-black [&_video]:block"
          style={{
            width: "100%",
            height: 400,
            minHeight: 400,
            background: "black",
            borderRadius: 12,
          }}
          aria-label="Live stream video"
        />
        {status === "watching" ? (
          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-600/90 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-lg shadow-emerald-900/40">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
              </span>
              Watching live
            </span>
          </div>
        ) : null}
        {status === "connecting" || status === "idle" ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/50 text-sm text-white/70">
            {status === "idle" ? "Preparing…" : "Connecting to stream…"}
          </div>
        ) : null}
      </div>

      <div ref={audioContainerRef} className="sr-only" aria-hidden />

      {broadcasterLabel ? (
        <p className="text-center text-sm text-white/60">
          <span className="text-white/40">Host: </span>
          <span className="font-medium text-white/85">{broadcasterLabel}</span>
        </p>
      ) : null}

      {status === "error" && errorMsg ? (
        <div
          className="rounded-2xl border border-rose-500/30 bg-rose-950/50 px-4 py-3 text-left text-sm text-rose-100/95"
          role="alert"
        >
          <p>{errorMsg}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void connect()}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
            >
              Retry
            </button>
            {errorMsg.includes("Sign in") ? (
              <Link
                href={`/login?next=${encodeURIComponent(`/live/watch/${encodeURIComponent(roomName)}`)}`}
                className="rounded-lg bg-fuchsia-600/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-fuchsia-500"
              >
                Sign in
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {status === "ended" ? (
        <p className="text-center text-sm text-white/55">The stream has ended.</p>
      ) : null}
    </div>
  )
}
