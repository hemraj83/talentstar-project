/** Upload / media classification: solo, group, or AI-generated. REQUIRED on videos. */
export type ContentType = "solo" | "group" | "ai"

/**
 * Talent category (performance vertical). REQUIRED on `TalentVideo`.
 * Note: `contentType` is separate (solo/group human vs AI-generated media).
 */
export type TalentCategory =
  | "singing"
  | "dance"
  | "acting"
  | "comedy"
  | "magic"
  | "gymnastics"
  | "yoga"
  | "voice"
  | "math"
  | "unique"
  | "inspiring"
  | "limitless"

/** Live hub / broadcast — used on `LiveStream` only, not on VOD cards. */
export type StreamCategory = TalentCategory | "live"

/** Skill / format tag for creator profiles. */
export type CreatorTalentType = Exclude<TalentCategory, "inspiring" | "limitless">

export type Creator = {
  id: string
  handle: string
  displayName: string
  avatarUrl: string
  bio: string
  followers: number
  categories: TalentCategory[]
  isInspiring?: boolean
  talentType?: CreatorTalentType
  isLimitlessTalent?: boolean
  story?: string
  trustScore?: number
}

export type VideoStats = {
  views: number
  likes: number
  comments: number
  shares: number
  watchTimeSeconds: number
}

/**
 * Canonical video model — `category` is talent vertical; `contentType` is solo / group / AI.
 * (Thumbnail field name `thumbnailUrl` is the app-wide property; not `thumbnail`.)
 */
export type TalentVideo = {
  id: string
  uid?: string
  username?: string
  userProfilePic?: string
  title: string
  description: string
  category: TalentCategory
  secondaryTags?: CreatorTalentType[]
  creatorId: string
  thumbnailUrl: string
  videoUrl: string
  durationSeconds: number
  createdAtISO: string
  stats: VideoStats
  contentType: ContentType
  isLocked?: boolean
  unlockPrice?: number
}

export type LiveStream = {
  id: string
  title: string
  category: StreamCategory
  creatorId: string
  thumbnailUrl: string
  isLive: boolean
  viewers: number
  startedAtISO: string
  isSportsBroadcast?: boolean
}
