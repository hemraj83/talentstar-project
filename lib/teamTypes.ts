export type TeamRole = "leader" | "player" | "manager"

export type TeamMember = {
  userId: string
  role: TeamRole
  joinedAtISO: string
  /** Optional link to a creator profile for display and stats. */
  creatorId?: string | null
}

export type Team = {
  id: string
  /** URL segment, unique. */
  slug: string
  name: string
  bio: string
  avatarUrl: string
  createdAtISO: string
  /** User who created the team (always initial leader). */
  createdByUserId: string
  members: TeamMember[]
}
