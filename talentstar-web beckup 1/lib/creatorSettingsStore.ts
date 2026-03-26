/**
 * Creator settings – paywall, tips, comment unlock, preview duration, inclusive tagging.
 */

import path from "path"
import type { Creator } from "@/lib/types"
import {
  CREATOR_SETTINGS_DEFAULTS,
  type CreatorSettings,
  type CreatorSettingsPatch,
} from "@/lib/creatorSettingsTypes"
import { safeRead, safeWrite } from "@/lib/safeJson"

const SETTINGS_JSON = path.join(process.cwd(), "data", "creator-settings.json")

export type { CreatorSettings, CreatorSettingsPatch } from "@/lib/creatorSettingsTypes"
export { CREATOR_SETTINGS_DEFAULTS } from "@/lib/creatorSettingsTypes"

const DEFAULTS: CreatorSettings = CREATOR_SETTINGS_DEFAULTS

type Store = {
  version: number
  creators: Record<string, CreatorSettings>
}

const DEFAULT_STORE: Store = { version: 1, creators: {} }

/** Migrate legacy `isSpecialCategory` JSON → `isInspiring`. */
function readIsInspiringFromStored(row: Record<string, unknown>): boolean {
  if (typeof row.isInspiring === "boolean") return row.isInspiring
  if (typeof row.isSpecialCategory === "boolean") return row.isSpecialCategory
  return false
}

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(SETTINGS_JSON, DEFAULT_STORE)
  return parsed?.version === 1 && typeof parsed.creators === "object" ? parsed : DEFAULT_STORE
}

async function save(store: Store): Promise<void> {
  await safeWrite(SETTINGS_JSON, store)
}

export async function getCreatorSettings(creatorId: string): Promise<CreatorSettings> {
  const store = await load()
  const s = store.creators[creatorId]
  const merged = s ? { ...DEFAULTS, ...s } : { ...DEFAULTS }
  const row = { ...DEFAULTS, ...(s ?? {}) } as unknown as Record<string, unknown>
  return {
    ...merged,
    isInspiring: readIsInspiringFromStored(row),
    isLimitlessTalent: merged.isLimitlessTalent ?? false,
    talentType: merged.talentType === null ? undefined : merged.talentType,
    story: merged.story === null ? undefined : merged.story,
  }
}

export async function saveCreatorSettings(
  creatorId: string,
  updates: CreatorSettingsPatch,
): Promise<CreatorSettings> {
  const store = await load()
  const current = store.creators[creatorId] ?? {}
  const { talentType: talentTypeUpdate, story: storyUpdate, ...rest } = updates
  let next: CreatorSettings = { ...DEFAULTS, ...current, ...rest }

  if (talentTypeUpdate === null) {
    next = { ...next, talentType: null }
  } else if (talentTypeUpdate !== undefined) {
    next = { ...next, talentType: talentTypeUpdate }
  }

  if (storyUpdate === null) {
    next = { ...next, story: null }
  } else if (storyUpdate !== undefined) {
    const trimmed = storyUpdate.trim()
    next = { ...next, story: trimmed.length ? trimmed : null }
  }

  store.creators[creatorId] = next
  await save(store)
  return {
    ...next,
    isInspiring: next.isInspiring ?? false,
    isLimitlessTalent: next.isLimitlessTalent ?? false,
    talentType: next.talentType === null ? undefined : next.talentType,
    story: next.story === null ? undefined : next.story,
  }
}

/** Merge persisted settings onto static creator records (seed data + defaults). */
export async function enrichCreatorsWithSettings(creators: Creator[]): Promise<Creator[]> {
  const store = await load()
  return creators.map((c) => {
    const s = store.creators[c.id]
    if (!s) return c
    const row = s as unknown as Record<string, unknown>
    const fromStore =
      typeof row.isInspiring === "boolean"
        ? row.isInspiring
        : typeof row.isSpecialCategory === "boolean"
          ? row.isSpecialCategory
          : undefined
    return {
      ...c,
      isInspiring: fromStore !== undefined ? fromStore : c.isInspiring,
      isLimitlessTalent:
        s.isLimitlessTalent !== undefined ? s.isLimitlessTalent : c.isLimitlessTalent,
      talentType:
        s.talentType === null
          ? undefined
          : s.talentType !== undefined
            ? s.talentType
            : c.talentType,
      story:
        s.story === null
          ? undefined
          : s.story !== undefined
            ? s.story
            : c.story,
    }
  })
}
