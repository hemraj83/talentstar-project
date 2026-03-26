import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import type { ContextualHelpKey } from "@/lib/userOnboardingStore"
import { CONTEXTUAL_HELP_KEYS, getUserOnboarding, patchUserOnboarding } from "@/lib/userOnboardingStore"
import { z } from "zod"

const patchSchema = z.object({
  walletTooltipDismissed: z.boolean().optional(),
  contextualHelpSeen: z.record(z.string(), z.boolean()).optional(),
})

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const state = await getUserOnboarding(auth.userId)
    return NextResponse.json({
      walletTooltipDismissed: Boolean(state.walletTooltipDismissed),
      contextualHelpSeen: state.contextualHelpSeen ?? {},
    })
  } catch (e) {
    logApiError(e, { route: "GET /api/user/onboarding" })
    return apiError("Failed to load onboarding", 500)
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId

    let raw: unknown
    try {
      raw = await request.json()
    } catch {
      return apiError("Invalid JSON", 400)
    }

    const parsed = patchSchema.safeParse(raw)
    if (!parsed.success) return apiError("Invalid body", 400)

    const body = parsed.data
    const patch: Parameters<typeof patchUserOnboarding>[1] = {}
    if (typeof body.walletTooltipDismissed === "boolean") {
      patch.walletTooltipDismissed = body.walletTooltipDismissed
    }
    if (body.contextualHelpSeen && typeof body.contextualHelpSeen === "object") {
      const seen: Partial<Record<ContextualHelpKey, boolean>> = {}
      for (const k of CONTEXTUAL_HELP_KEYS) {
        const v = body.contextualHelpSeen[k]
        if (typeof v === "boolean") seen[k] = v
      }
      if (Object.keys(seen).length > 0) {
        patch.contextualHelpSeen = seen
      }
    }

    if (Object.keys(patch).length === 0) return apiError("No valid fields to update", 400)
    const state = await patchUserOnboarding(userId, patch)
    return NextResponse.json({
      success: true,
      walletTooltipDismissed: state.walletTooltipDismissed,
      contextualHelpSeen: state.contextualHelpSeen ?? {},
    })
  } catch (e) {
    logApiError(e, { route: "POST /api/user/onboarding" })
    return apiError("Update failed", 500)
  }
}
