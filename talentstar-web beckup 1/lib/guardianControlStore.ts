import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const GUARDIAN_JSON = path.join(process.cwd(), "data", "guardian-control.json")

export type ChatSafetyMode = "off" | "standard" | "strict"

export type ChildGuardianPolicy = {
  earningsLocked: boolean
  chatSafetyMode: ChatSafetyMode
}

export type GuardianActivity = {
  id: string
  createdAt: string
  userId: string
  type: string
  severity: "low" | "medium" | "high"
  detail?: string
}

export type GuardianAlert = {
  id: string
  createdAt: string
  childId: string
  type: "suspicious_activity" | "unsafe_interaction" | "content_theft" | "earnings_locked_action"
  severity: "medium" | "high"
  message: string
}

type Store = {
  version: 1
  parents: Record<string, { displayName: string; childIds: string[] }>
  childPolicies: Record<string, ChildGuardianPolicy>
  activity: GuardianActivity[]
  alerts: GuardianAlert[]
}

const EMPTY: Store = {
  version: 1,
  parents: {},
  childPolicies: {},
  activity: [],
  alerts: [],
}

const DEFAULT_POLICY: ChildGuardianPolicy = {
  earningsLocked: false,
  chatSafetyMode: "standard",
}

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(GUARDIAN_JSON, EMPTY)
  if (
    parsed?.version !== 1 ||
    typeof parsed.parents !== "object" ||
    typeof parsed.childPolicies !== "object" ||
    !Array.isArray(parsed.activity) ||
    !Array.isArray(parsed.alerts)
  ) {
    return EMPTY
  }
  return parsed
}

async function save(store: Store): Promise<void> {
  await safeWrite(GUARDIAN_JSON, store)
}

function isChildInAnyParent(store: Store, userId: string): boolean {
  return Object.values(store.parents).some((p) => p.childIds.includes(userId))
}

function isUnsafeMessageCore(text: string): boolean {
  const t = text.toLowerCase()
  const risky = [
    "send pics",
    "nude",
    "meet me",
    "come alone",
    "secret chat",
    "don't tell parents",
    "share your number",
    "whatsapp me",
    "telegram me",
  ]
  return risky.some((x) => t.includes(x))
}

function hasExternalContact(text: string): boolean {
  const t = text.toLowerCase()
  return /@|discord|telegram|whatsapp|snap|instagram|[0-9]{9,}/.test(t)
}

export async function getChildGuardianPolicy(childId: string): Promise<ChildGuardianPolicy> {
  const store = await load()
  if (store.childPolicies[childId]) return store.childPolicies[childId]
  return { ...DEFAULT_POLICY }
}

export async function linkParentToChild(parentId: string, childId: string): Promise<void> {
  const store = await load()
  const parent = store.parents[parentId] ?? { displayName: "Parent", childIds: [] }
  if (!parent.childIds.includes(childId)) parent.childIds.push(childId)
  store.parents[parentId] = parent
  if (!store.childPolicies[childId]) store.childPolicies[childId] = { ...DEFAULT_POLICY }
  await save(store)
}

export async function updateChildGuardianPolicy(
  childId: string,
  patch: Partial<ChildGuardianPolicy>,
): Promise<ChildGuardianPolicy> {
  const store = await load()
  const next = { ...DEFAULT_POLICY, ...(store.childPolicies[childId] ?? {}), ...patch }
  store.childPolicies[childId] = next
  await save(store)
  return next
}

export async function isEarningsLockedByGuardian(userId: string): Promise<boolean> {
  const policy = await getChildGuardianPolicy(userId)
  return policy.earningsLocked
}

export async function logGuardianActivity(input: Omit<GuardianActivity, "id" | "createdAt">): Promise<void> {
  const store = await load()
  store.activity.unshift({
    id: `ga_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
    ...input,
  })
  if (store.activity.length > 2000) store.activity.length = 2000
  await save(store)
}

export async function createGuardianAlert(input: Omit<GuardianAlert, "id" | "createdAt">): Promise<void> {
  const store = await load()
  store.alerts.unshift({
    id: `al_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
    ...input,
  })
  if (store.alerts.length > 800) store.alerts.length = 800
  await save(store)
}

export async function evaluateChatSafety(input: {
  userId: string
  message: string
  channel: "live_chat" | "dm"
}): Promise<{ blocked: boolean; reason?: string }> {
  const store = await load()
  const policy = { ...DEFAULT_POLICY, ...(store.childPolicies[input.userId] ?? {}) }
  const isMinor = isChildInAnyParent(store, input.userId)
  if (!isMinor || policy.chatSafetyMode === "off") return { blocked: false }

  const unsafe = isUnsafeMessageCore(input.message)
  const strictContact = policy.chatSafetyMode === "strict" && hasExternalContact(input.message)
  if (!unsafe && !strictContact) return { blocked: false }

  const reason = unsafe ? "Unsafe interaction pattern detected." : "External contact sharing blocked."
  store.activity.unshift({
    id: `ga_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
    userId: input.userId,
    type: `blocked_${input.channel}`,
    severity: "high",
    detail: reason,
  })
  store.alerts.unshift({
    id: `al_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
    childId: input.userId,
    type: "unsafe_interaction",
    severity: "high",
    message: reason,
  })
  if (store.activity.length > 2000) store.activity.length = 2000
  if (store.alerts.length > 800) store.alerts.length = 800
  await save(store)
  return { blocked: true, reason }
}

export async function shouldBlockDMUnlockForGuardian(fromUserId: string, toUserId: string): Promise<boolean> {
  const [fromPolicy, toPolicy] = await Promise.all([
    getChildGuardianPolicy(fromUserId),
    getChildGuardianPolicy(toUserId),
  ])
  return fromPolicy.chatSafetyMode !== "off" || toPolicy.chatSafetyMode !== "off"
}

export async function getParentGuardianDashboard(parentId: string): Promise<{
  parentId: string
  parentName: string
  children: Array<{ childId: string; policy: ChildGuardianPolicy }>
  alerts: GuardianAlert[]
  activity: GuardianActivity[]
}> {
  const store = await load()
  const parent = store.parents[parentId] ?? { displayName: "Parent", childIds: [] }
  const children = parent.childIds.map((childId) => ({
    childId,
    policy: { ...DEFAULT_POLICY, ...(store.childPolicies[childId] ?? {}) },
  }))
  const childSet = new Set(parent.childIds)
  const alerts = store.alerts.filter((a) => childSet.has(a.childId)).slice(0, 40)
  const activity = store.activity.filter((a) => childSet.has(a.userId)).slice(0, 60)
  return {
    parentId,
    parentName: parent.displayName,
    children,
    alerts,
    activity,
  }
}
