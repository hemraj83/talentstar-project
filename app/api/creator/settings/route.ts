import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { creators } from "@/data/videos"
import type { CreatorSettingsPatch } from "@/lib/creatorSettingsTypes"
import { parseCreatorTalentType } from "@/lib/parseCategory"
import { saveCreatorSettings } from "@/lib/creatorSettingsStore"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const creatorId = String(searchParams.get("creatorId") ?? "").trim().slice(0, 128)

    if (!creatorId) return apiError("creatorId is required")

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator) return apiError("Creator not found", 404)

    const { getCreatorSettings } = await import("@/lib/creatorSettingsStore")
    const settings = await getCreatorSettings(creatorId)
    return NextResponse.json(settings)
  } catch (e) {
    logApiError(e, { route: "/api/creator/settings" })
    return apiError("Settings fetch failed", 500)
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      creatorId?: string
      defaultUnlockPrice?: number
      defaultIsLocked?: boolean
      commentUnlockEnabled?: boolean
      tipEnabled?: boolean
      minTipAmount?: number
      previewDuration?: number
      isInspiring?: boolean
      /** @deprecated use isInspiring */
      isSpecialCategory?: boolean
      isLimitlessTalent?: boolean
      talentType?: string | null
      story?: string | null
    }

    const creatorId = String(body.creatorId ?? "").trim().slice(0, 128)
    if (!creatorId) return apiError("creatorId is required")

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator) return apiError("Creator not found", 404)

    const updates: CreatorSettingsPatch = {}
    if (typeof body.defaultUnlockPrice === "number") {
      updates.defaultUnlockPrice = Math.max(100, Math.min(5000, body.defaultUnlockPrice))
    }
    if (typeof body.defaultIsLocked === "boolean") updates.defaultIsLocked = body.defaultIsLocked
    if (typeof body.commentUnlockEnabled === "boolean") updates.commentUnlockEnabled = body.commentUnlockEnabled
    if (typeof body.tipEnabled === "boolean") updates.tipEnabled = body.tipEnabled
    if (typeof body.minTipAmount === "number") {
      updates.minTipAmount = Math.max(100, Math.min(10000, body.minTipAmount))
    }
    if (typeof body.previewDuration === "number") {
      updates.previewDuration = Math.max(5, Math.min(60, body.previewDuration))
    }
    if (typeof body.isInspiring === "boolean") {
      updates.isInspiring = body.isInspiring
    } else if (typeof body.isSpecialCategory === "boolean") {
      updates.isInspiring = body.isSpecialCategory
    }
    if (typeof body.isLimitlessTalent === "boolean") {
      updates.isLimitlessTalent = body.isLimitlessTalent
    }
    if (body.story === null) {
      updates.story = null
    } else if (typeof body.story === "string") {
      const s = body.story.trim()
      if (s.length > 4000) return apiError("story must be at most 4000 characters", 400)
      updates.story = s.length ? s : null
    }
    if (body.talentType === null) {
      updates.talentType = null
    } else if (typeof body.talentType === "string") {
      const parsed = parseCreatorTalentType(body.talentType)
      if (!parsed) return apiError("Invalid talentType", 400)
      updates.talentType = parsed
    }

    const settings = await saveCreatorSettings(creatorId, updates)
    return NextResponse.json(settings)
  } catch (e) {
    logApiError(e, { route: "/api/creator/settings" })
    return apiError("Settings save failed", 500)
  }
}
