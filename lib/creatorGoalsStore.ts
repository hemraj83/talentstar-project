/**
 * Creator funding goals.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const GOALS_JSON = path.join(process.cwd(), "data", "creator-goals.json")

export type CreatorGoal = {
  creatorId: string
  goalAmount: number
  goalTitle: string
  currentAmount: number
  updatedAt: string
}

type Store = { version: number; goals: Record<string, CreatorGoal> }

const DEFAULT_STORE: Store = { version: 1, goals: {} }

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(GOALS_JSON, DEFAULT_STORE)
  return parsed?.version === 1 && typeof parsed.goals === "object" ? parsed : DEFAULT_STORE
}

async function save(store: Store): Promise<void> {
  await safeWrite(GOALS_JSON, store)
}

export async function getCreatorGoal(creatorId: string): Promise<CreatorGoal | null> {
  const store = await load()
  return store.goals[creatorId] ?? null
}

export async function setCreatorGoal(
  creatorId: string,
  goalAmount: number,
  goalTitle: string,
): Promise<CreatorGoal> {
  const store = await load()
  const existing = store.goals[creatorId]
  const now = new Date().toISOString()
  const goal: CreatorGoal = {
    creatorId,
    goalAmount,
    goalTitle,
    currentAmount: existing?.currentAmount ?? 0,
    updatedAt: now,
  }
  store.goals[creatorId] = goal
  await save(store)
  return goal
}

export async function addGoalFunding(creatorId: string, amount: number): Promise<void> {
  const store = await load()
  const g = store.goals[creatorId]
  if (!g) return
  g.currentAmount += amount
  g.updatedAt = new Date().toISOString()
  await save(store)
}
