/**
 * Central place to trigger notifications. Call from API routes.
 */
import { createNotification } from "@/lib/notificationStore"
import { creators } from "@/data/videos"

export async function notifyNewFollower({
  creatorId,
  followerUserId,
}: {
  creatorId: string
  followerUserId: string
}): Promise<void> {
  if (creatorId === followerUserId) return
  await createNotification({
    userId: creatorId,
    type: "new_follower",
    actorId: followerUserId,
    videoId: null,
  })
}

export async function notifyNewVideo({
  creatorId,
  videoId,
  followerUserIds,
}: {
  creatorId: string
  videoId: string
  followerUserIds: string[]
}): Promise<void> {
  for (const userId of followerUserIds) {
    if (userId === creatorId) continue
    await createNotification({
      userId,
      type: "new_video",
      actorId: creatorId,
      videoId,
    })
  }
}

export async function notifyLike({
  creatorId,
  videoId,
  likerUserId,
}: {
  creatorId: string
  videoId: string
  likerUserId: string
}): Promise<void> {
  if (creatorId === likerUserId) return
  await createNotification({
    userId: creatorId,
    type: "like",
    actorId: likerUserId,
    videoId,
  })
}

export async function notifyComment({
  creatorId,
  videoId,
  commenterUserId,
}: {
  creatorId: string
  videoId: string
  commenterUserId: string
}): Promise<void> {
  if (creatorId === commenterUserId) return
  await createNotification({
    userId: creatorId,
    type: "comment",
    actorId: commenterUserId,
    videoId,
  })
}

export async function notifyTip({
  creatorId,
  tipperUserId,
  amount,
  videoId,
}: {
  creatorId: string
  tipperUserId: string
  amount: number
  videoId?: string | null
}): Promise<void> {
  if (creatorId === tipperUserId) return
  await createNotification({
    userId: creatorId,
    type: "tip",
    actorId: tipperUserId,
    videoId: videoId ?? null,
  })
}

export async function notifyUnlock({
  creatorId,
  unlockerUserId,
  videoId,
}: {
  creatorId: string
  unlockerUserId: string
  videoId: string
}): Promise<void> {
  if (creatorId === unlockerUserId) return
  await createNotification({
    userId: creatorId,
    type: "unlock",
    actorId: unlockerUserId,
    videoId,
  })
}

export function getCreatorDisplayName(creatorId: string): string {
  const c = creators.find((x) => x.id === creatorId)
  return c?.displayName ?? "Someone"
}
