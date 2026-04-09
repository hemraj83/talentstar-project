import "server-only"

import { AccessToken } from "livekit-server-sdk"

/** `publish` = go live; `subscribe` = watch only (no tracks published). */
export type LiveKitJoinMode = "publish" | "subscribe"

/**
 * Mint a LiveKit JWT for the given room and participant identity.
 * Requires LIVEKIT_API_KEY and LIVEKIT_API_SECRET (see .env.example).
 */
export async function createLiveKitToken(
  roomName: string,
  userId: string,
  mode: LiveKitJoinMode = "publish",
): Promise<string> {
  const apiKey = process.env.LIVEKIT_API_KEY
  const apiSecret = process.env.LIVEKIT_API_SECRET
  if (!apiKey?.trim() || !apiSecret?.trim()) {
    throw new Error("LIVEKIT_API_KEY and LIVEKIT_API_SECRET must be set")
  }

  const at = new AccessToken(apiKey, apiSecret, { identity: userId })

  if (mode === "subscribe") {
    // JWT `video` claim: join this room, subscribe only (no publish).
    // roomJoin + room are required to enter the room; canSubscribe must be true to receive tracks.
    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: false,
      canSubscribe: true,
      canPublishData: false,
    })
  } else {
    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    })
  }

  return at.toJwt()
}
