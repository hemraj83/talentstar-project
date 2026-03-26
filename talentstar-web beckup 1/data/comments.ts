export type Comment = {
  id: string
  videoId: string
  authorHandle: string
  authorName: string
  message: string
  createdAtISO: string
  likes: number
  parentId: string | null
  /** Anonymous user id who authored this comment (optional for seed data). */
  userId?: string | null
  /** Creator-pinned comment (only one per video). */
  pinned?: boolean
  /** Auto-hidden by moderation (Limitless Talent safety). */
  hidden?: boolean
}

export const comments: Comment[] = [
  {
    id: "cm1",
    videoId: "v1",
    authorHandle: "soundscout",
    authorName: "Sound Scout",
    message: "That run at 0:42 was insane. Pure control.",
    createdAtISO: "2026-03-16T11:20:00.000Z",
    likes: 214,
    parentId: null,
  },
  {
    id: "cm2",
    videoId: "v1",
    authorHandle: "talentkid",
    authorName: "TalentKid",
    message: "Appreciate it—recorded this in one take.",
    createdAtISO: "2026-03-16T12:05:00.000Z",
    likes: 482,
    parentId: "cm1",
  },
  {
    id: "cm3",
    videoId: "v3",
    authorHandle: "beatmirror",
    authorName: "Beat Mirror",
    message: "The transitions feel so cinematic. Keep this style.",
    createdAtISO: "2026-03-15T08:10:00.000Z",
    likes: 88,
    parentId: null,
  },
  {
    id: "cm4",
    videoId: "v3",
    authorHandle: "dancestar",
    authorName: "DanceStar",
    message: "Thank you! Tutorial version dropping tomorrow.",
    createdAtISO: "2026-03-15T09:45:00.000Z",
    likes: 120,
    parentId: "cm3",
  },
]

export function getCommentsForVideo(videoId: string) {
  return comments.filter((c) => c.videoId === videoId)
}

