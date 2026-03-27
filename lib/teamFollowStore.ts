import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const JSON_PATH = path.join(process.cwd(), "data", "team-follows.json")

type Store = {
  version: number
  /** teamId -> followers */
  teams: Record<string, { followedBy: Record<string, true> }>
}

function empty(): Store {
  return { version: 1, teams: {} }
}

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(JSON_PATH, empty())
  if (parsed?.version === 1 && parsed.teams && typeof parsed.teams === "object") return parsed
  return empty()
}

async function save(store: Store): Promise<void> {
  await safeWrite(JSON_PATH, store)
}

function getOrCreateTeam(store: Store, teamId: string) {
  if (!store.teams[teamId]) store.teams[teamId] = { followedBy: {} }
  return store.teams[teamId]
}

export async function getTeamFollowState(teamId: string, userId: string): Promise<boolean> {
  const store = await load()
  return Boolean(store.teams[teamId]?.followedBy[userId])
}

export async function getTeamFollowerCount(teamId: string): Promise<number> {
  const store = await load()
  return Object.keys(store.teams[teamId]?.followedBy ?? {}).length
}

export async function followTeam(teamId: string, userId: string): Promise<{ following: boolean; count: number }> {
  const store = await load()
  const t = getOrCreateTeam(store, teamId)
  t.followedBy[userId] = true
  const count = Object.keys(t.followedBy).length
  await save(store)
  return { following: true, count }
}

export async function unfollowTeam(teamId: string, userId: string): Promise<{ following: boolean; count: number }> {
  const store = await load()
  const t = getOrCreateTeam(store, teamId)
  delete t.followedBy[userId]
  const count = Object.keys(t.followedBy).length
  await save(store)
  return { following: false, count }
}
