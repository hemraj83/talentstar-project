/**
 * Lightweight onboarding flags — data/user-onboarding.json
 * Avoids repeating contextual tooltips once dismissed.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DATA_DIR = path.join(process.cwd(), "data")
const ONBOARDING_JSON = path.join(DATA_DIR, "user-onboarding.json")

export const CONTEXTUAL_HELP_KEYS = ["wallet_open", "live_join", "tip_send"] as const
export type ContextualHelpKey = (typeof CONTEXTUAL_HELP_KEYS)[number]

export type UserOnboardingState = {
  /** User closed the wallet hint (Got it / timeout / opened wallet). */
  walletTooltipDismissed?: boolean
  /** One-time contextual help popups (wallet open, live join, tip send). */
  contextualHelpSeen?: Partial<Record<ContextualHelpKey, boolean>>
}

type Store = Record<string, UserOnboardingState>

function sanitizeSeen(
  raw: unknown,
): Partial<Record<ContextualHelpKey, boolean>> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined
  const out: Partial<Record<ContextualHelpKey, boolean>> = {}
  for (const k of CONTEXTUAL_HELP_KEYS) {
    const v = (raw as Record<string, unknown>)[k]
    if (typeof v === "boolean") out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

async function load(): Promise<Store> {
  const parsed = await safeRead<unknown>(ONBOARDING_JSON, {})
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
  const store: Store = {}
  for (const [uid, v] of Object.entries(parsed as Record<string, unknown>)) {
    if (!v || typeof v !== "object" || Array.isArray(v)) continue
    const o = v as {
      walletTooltipDismissed?: boolean
      contextualHelpSeen?: unknown
    }
    store[uid] = {
      ...(typeof o.walletTooltipDismissed === "boolean"
        ? { walletTooltipDismissed: o.walletTooltipDismissed }
        : {}),
      ...(sanitizeSeen(o.contextualHelpSeen)
        ? { contextualHelpSeen: sanitizeSeen(o.contextualHelpSeen) }
        : {}),
    }
  }
  return store
}

export async function getUserOnboarding(userId: string): Promise<UserOnboardingState> {
  const store = await load()
  return store[userId] ?? {}
}

export async function patchUserOnboarding(
  userId: string,
  patch: Partial<UserOnboardingState>,
): Promise<UserOnboardingState> {
  const store = await load()
  const cur = store[userId] ?? {}
  const next: UserOnboardingState = { ...cur, ...patch }
  if (patch.contextualHelpSeen) {
    next.contextualHelpSeen = { ...cur.contextualHelpSeen, ...patch.contextualHelpSeen }
  }
  store[userId] = next
  await safeWrite(ONBOARDING_JSON, store)
  return next
}
