export type StatusCategoryTag = "practice" | "teaser" | "live" | "daily"
export type StatusType = "image" | "video"

export type CreatorMini = {
  handle: string
  displayName: string
  avatarUrl: string
}

export type StatusItem = {
  id: string
  userId: string
  mediaUrl: string
  type: StatusType
  caption: string
  categoryTag: StatusCategoryTag
  createdAt: string
  expiresAt: string
  viewsCount: number
  seenBy: string[]
  creator: CreatorMini
  seen: boolean
}

