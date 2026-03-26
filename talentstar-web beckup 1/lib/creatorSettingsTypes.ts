import type { CreatorTalentType } from "@/lib/types"

export type CreatorSettings = {
  defaultUnlockPrice: number
  defaultIsLocked: boolean
  commentUnlockEnabled: boolean
  tipEnabled: boolean
  minTipAmount: number
  previewDuration: number
  isInspiring: boolean
  isLimitlessTalent: boolean
  /** Persisted JSON may use `null` to mean “cleared”; API normalizes to `undefined`. */
  talentType?: CreatorTalentType | null
  /** Optional story; `null` clears. */
  story?: string | null
}

export const CREATOR_SETTINGS_DEFAULTS: CreatorSettings = {
  defaultUnlockPrice: 500,
  defaultIsLocked: false,
  commentUnlockEnabled: true,
  tipEnabled: true,
  minTipAmount: 100,
  previewDuration: 10,
  isInspiring: false,
  isLimitlessTalent: false,
}

/** PATCH body / partial save (talentType / story may be null to clear). */
export type CreatorSettingsPatch = Partial<Omit<CreatorSettings, "talentType" | "story">> & {
  talentType?: CreatorTalentType | null
  story?: string | null
}
