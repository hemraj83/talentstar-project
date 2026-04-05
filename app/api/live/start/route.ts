import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { createSession } from "@/lib/liveStore"
import type { StreamCategory } from "@/lib/types"
import { creators } from "@/data/videos"
import { requireAuthContext, requireRoles } from "@/lib/auth/authContext"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { liveStartSchema } from "@/lib/schemas/liveStart"
import { canUserStartLiveForCreator } from "@/lib/liveStartPolicy"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthContext(request)
    if (auth instanceof Response) return auth
    const forbidden = requireRoles(auth, ["admin", "creator"])
    if (forbidden) return forbidden

    const parsed = await parseJsonBody(request, liveStartSchema)
    if (!parsed.ok) return parsed.response

    const body = parsed.data
    const { creatorId, title, category, moderatorUserIds, sports: sportsBody } = body
    const broadcasterUserId = auth.userId

    if (!creatorId) return NextResponse.json({ error: "creatorId is required" }, { status: 400 })
    if (!title) return NextResponse.json({ error: "title is required" }, { status: 400 })

    if (!canUserStartLiveForCreator(auth, creatorId)) {
      return NextResponse.json({ error: "Not authorized to go live for this channel" }, { status: 403 })
    }

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator || creator.id === "upload") return NextResponse.json({ error: "Creator not found" }, { status: 404 })

    const hasSports =
      sportsBody &&
      typeof sportsBody.homeTeamName === "string" &&
      typeof sportsBody.awayTeamName === "string"

    const session = await createSession(creatorId, title, category as StreamCategory, {
      broadcasterUserId,
      moderatorUserIds,
      sports: hasSports
        ? {
            homeTeamName: sportsBody!.homeTeamName!,
            awayTeamName: sportsBody!.awayTeamName!,
            homeTeamId: sportsBody!.homeTeamId ?? null,
            awayTeamId: sportsBody!.awayTeamId ?? null,
          }
        : null,
    })
    return NextResponse.json({ success: true, session })
  } catch (e) {
    if (e instanceof Error && e.message.includes("already has active")) {
      return NextResponse.json({ error: "Creator already has an active live session" }, { status: 400 })
    }
    logApiError(e, { route: "/api/live/start" })
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
