import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"
import type { Team, TeamMember, TeamRole } from "@/lib/teamTypes"

const TEAMS_JSON = path.join(process.cwd(), "data", "teams.json")

type Store = {
  version: number
  teams: Team[]
}

function emptyStore(): Store {
  return { version: 1, teams: [] }
}

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(TEAMS_JSON, emptyStore())
  if (parsed?.version === 1 && Array.isArray(parsed.teams)) return parsed
  return emptyStore()
}

async function save(store: Store): Promise<void> {
  await safeWrite(TEAMS_JSON, store)
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "team"
}

export function findLeader(team: Team): TeamMember | undefined {
  return team.members.find((m) => m.role === "leader")
}

export function getMember(team: Team, userId: string): TeamMember | undefined {
  return team.members.find((m) => m.userId === userId)
}

export function canManageMembers(team: Team, actorUserId: string): boolean {
  const m = getMember(team, actorUserId)
  return m?.role === "leader" || m?.role === "manager"
}

export function canEditRoles(team: Team, actorUserId: string): boolean {
  return getMember(team, actorUserId)?.role === "leader"
}

export async function listTeams(): Promise<Team[]> {
  const store = await load()
  return [...store.teams].sort(
    (a, b) => Date.parse(b.createdAtISO) - Date.parse(a.createdAtISO),
  )
}

export async function getTeamBySlug(slug: string): Promise<Team | null> {
  const store = await load()
  return store.teams.find((t) => t.slug === slug) ?? null
}

export async function getTeamById(id: string): Promise<Team | null> {
  const store = await load()
  return store.teams.find((t) => t.id === id) ?? null
}

async function ensureUniqueSlug(base: string): Promise<string> {
  const store = await load()
  let slug = base
  let n = 0
  while (store.teams.some((t) => t.slug === slug)) {
    n += 1
    slug = `${base}-${n}`
  }
  return slug
}

export async function createTeam(input: {
  name: string
  bio: string
  avatarUrl?: string
  createdByUserId: string
  slug?: string
}): Promise<Team> {
  const store = await load()
  const name = input.name.trim().slice(0, 80)
  const bio = input.bio.trim().slice(0, 2000)
  if (!name) throw new Error("Team name is required")
  const baseSlug = slugify(input.slug?.trim() || name)
  const slug = await ensureUniqueSlug(baseSlug)
  const id = `team-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const now = new Date().toISOString()
  const team: Team = {
    id,
    slug,
    name,
    bio,
    avatarUrl: input.avatarUrl?.trim() || "/avatars/placeholder.svg",
    createdAtISO: now,
    createdByUserId: input.createdByUserId,
    members: [
      {
        userId: input.createdByUserId,
        role: "leader",
        joinedAtISO: now,
      },
    ],
  }
  store.teams.push(team)
  await save(store)
  return team
}

export async function updateTeamMeta(
  slug: string,
  actorUserId: string,
  patch: { name?: string; bio?: string; avatarUrl?: string },
): Promise<Team> {
  const store = await load()
  const idx = store.teams.findIndex((t) => t.slug === slug)
  if (idx < 0) throw new Error("Team not found")
  const team = store.teams[idx]
  if (findLeader(team)?.userId !== actorUserId) throw new Error("Only the leader can edit team profile")

  if (patch.name != null) team.name = patch.name.trim().slice(0, 80) || team.name
  if (patch.bio != null) team.bio = patch.bio.trim().slice(0, 2000)
  if (patch.avatarUrl != null) team.avatarUrl = patch.avatarUrl.trim() || team.avatarUrl

  store.teams[idx] = team
  await save(store)
  return team
}

export async function addTeamMember(
  slug: string,
  actorUserId: string,
  input: { userId: string; role: TeamRole; creatorId?: string | null },
): Promise<Team> {
  const store = await load()
  const idx = store.teams.findIndex((t) => t.slug === slug)
  if (idx < 0) throw new Error("Team not found")
  const team = store.teams[idx]

  if (!canManageMembers(team, actorUserId)) throw new Error("Not allowed to add members")
  const actor = getMember(team, actorUserId)
  if (actor?.role === "manager" && input.role !== "player") {
    throw new Error("Managers can only add players")
  }

  if (input.role === "leader") throw new Error("Cannot add a second leader")
  if (team.members.some((m) => m.userId === input.userId)) throw new Error("User is already a member")

  const now = new Date().toISOString()
  team.members.push({
    userId: input.userId.trim().slice(0, 80),
    role: input.role,
    joinedAtISO: now,
    creatorId: input.creatorId ?? undefined,
  })
  store.teams[idx] = team
  await save(store)
  return team
}

export async function updateMemberRole(
  slug: string,
  actorUserId: string,
  targetUserId: string,
  newRole: TeamRole,
): Promise<Team> {
  const store = await load()
  const idx = store.teams.findIndex((t) => t.slug === slug)
  if (idx < 0) throw new Error("Team not found")
  const team = store.teams[idx]

  if (!canEditRoles(team, actorUserId)) throw new Error("Only the leader can change roles")

  const target = getMember(team, targetUserId)
  if (!target) throw new Error("Member not found")
  if (target.role === "leader" && newRole !== "leader") {
    throw new Error("Promote another member to leader before changing the leader role")
  }
  if (newRole === "leader") {
    const prev = findLeader(team)
    if (prev && prev.userId !== targetUserId) {
      prev.role = "manager"
    }
    target.role = "leader"
  } else {
    target.role = newRole
  }

  store.teams[idx] = team
  await save(store)
  return team
}

export async function removeTeamMember(
  slug: string,
  actorUserId: string,
  targetUserId: string,
): Promise<Team> {
  const store = await load()
  const idx = store.teams.findIndex((t) => t.slug === slug)
  if (idx < 0) throw new Error("Team not found")
  const team = store.teams[idx]

  const target = getMember(team, targetUserId)
  if (!target) throw new Error("Member not found")
  if (target.role === "leader") throw new Error("Remove another member first; leader cannot be removed")

  const actor = getMember(team, actorUserId)
  if (!actor) throw new Error("Not a member")
  if (actor.role === "player") throw new Error("Players cannot remove members")
  if (actor.role === "manager" && target.role !== "player") {
    throw new Error("Managers can only remove players")
  }

  team.members = team.members.filter((m) => m.userId !== targetUserId)
  store.teams[idx] = team
  await save(store)
  return team
}
