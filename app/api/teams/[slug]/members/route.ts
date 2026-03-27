import { NextResponse } from "next/server"
import { apiError, logApiError } from "@/lib/api"
import type { TeamRole } from "@/lib/teamTypes"
import { addTeamMember, removeTeamMember, updateMemberRole } from "@/lib/teamStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"

const ROLES: TeamRole[] = ["leader", "player", "manager"]

function parseRole(v: unknown): TeamRole | null {
  if (typeof v !== "string") return null
  return ROLES.includes(v as TeamRole) ? (v as TeamRole) : null
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const actorUserId = auth.userId
    const { slug } = await context.params
    const body = (await request.json()) as {
      userId?: string
      role?: string
      creatorId?: string | null
    }
    const targetUserId = String(body.userId ?? "").trim().slice(0, 80)
    const role = parseRole(body.role)
    if (!targetUserId) return apiError("userId is required", 400)
    if (!role) return apiError("role must be leader, player, or manager", 400)

    const team = await addTeamMember(decodeURIComponent(slug), actorUserId, {
      userId: targetUserId,
      role,
      creatorId: body.creatorId,
    })
    return NextResponse.json({ team })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Add member failed"
    if (msg.includes("not found")) return apiError(msg, 404)
    if (msg.includes("Not allowed") || msg.includes("Managers")) return apiError(msg, 403)
    logApiError(e, { route: "/api/teams/[slug]/members POST" })
    return apiError(msg, 400)
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const actorUserId = auth.userId
    const { slug } = await context.params
    const body = (await request.json()) as {
      targetUserId?: string
      role?: string
    }
    const targetUserId = String(body.targetUserId ?? "").trim().slice(0, 80)
    const role = parseRole(body.role)
    if (!targetUserId || !role) {
      return apiError("targetUserId and valid role are required", 400)
    }

    const team = await updateMemberRole(
      decodeURIComponent(slug),
      actorUserId,
      targetUserId,
      role,
    )
    return NextResponse.json({ team })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Role update failed"
    if (msg.includes("not found")) return apiError(msg, 404)
    if (msg.includes("Only")) return apiError(msg, 403)
    if (msg.includes("Promote")) return apiError(msg, 400)
    logApiError(e, { route: "/api/teams/[slug]/members PATCH" })
    return apiError(msg, 400)
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const actorUserId = auth.userId
    const { slug } = await context.params
    const { searchParams } = new URL(request.url)
    const targetUserId = String(searchParams.get("targetUserId") ?? "").trim().slice(0, 80)
    if (!targetUserId) {
      return apiError("targetUserId query param is required", 400)
    }

    const team = await removeTeamMember(decodeURIComponent(slug), actorUserId, targetUserId)
    return NextResponse.json({ team })
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Remove failed"
    if (msg.includes("not found")) return apiError(msg, 404)
    if (msg.includes("cannot") || msg.includes("Players") || msg.includes("Managers")) {
      return apiError(msg, 403)
    }
    logApiError(e, { route: "/api/teams/[slug]/members DELETE" })
    return apiError(msg, 400)
  }
}
