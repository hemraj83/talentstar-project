export type StatusType = "image" | "video"

export type StatusCategoryTag = "practice" | "teaser" | "live" | "daily"

export type TalentStatus = {
  id: string
  /**
   * Creator id (e.g. `upload`, `c1`, `c2`...)
   * Used to show profile info.
   */
  userId: string
  mediaUrl: string
  type: StatusType
  caption: string
  categoryTag: StatusCategoryTag
  createdAt: string
  expiresAt: string
  viewsCount: number
  /**
   * Viewer identity (anonymous user id from `useAnonUserId`)
   * Used to prevent duplicate view counts.
   */
  seenBy: string[]
}

