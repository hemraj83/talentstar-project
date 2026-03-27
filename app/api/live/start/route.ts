import { NextResponse } from "next/server"
import { logApiError } from "@/lib/api"
import { createSession } from "@/lib/liveStore"
import type { StreamCategory } from "@/lib/types"
import { creators } from "@/data/videos"

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      creatorId?: string
      title?: string
      category?: string
      broadcasterUserId?: string
      moderatorUserIds?: unknown[]
      sports?: {
        homeTeamName?: string
        awayTeamName?: string
        homeTeamId?: string | null
        awayTeamId?: string | null
      }
    }
    const creatorId = String(body.creatorId ?? "").trim().slice(0, 128)
    const title = String(body.title ?? "").trim().slice(0, 200)
    const category = (body.category ?? "live") as StreamCategory
    const broadcasterUserId = String(body.broadcasterUserId ?? "").trim().slice(0, 128) || null
    const moderatorUserIds = Array.isArray(body.moderatorUserIds)
      ? body.moderatorUserIds
          .map((x) => String(x ?? "").trim())
          .filter((x) => x.length > 0)
          .slice(0, 20)
      : undefined
    const sportsBody = body.sports

    if (!creatorId) return NextResponse.json({ error: "creatorId is required" }, { status: 400 })
    if (!title) return NextResponse.json({ error: "title is required" }, { status: 400 })

    const creator = creators.find((c) => c.id === creatorId)
    if (!creator || creator.id === "upload") return NextResponse.json({ error: "Creator not found" }, { status: 404 })

    const hasSports =
      sportsBody &&
      typeof sportsBody.homeTeamName === "string" &&
      typeof sportsBody.awayTeamName === "string"

    if (hasSports && !broadcasterUserId) {
      return NextResponse.json(
        { error: "broadcasterUserId is required for sports (team vs team) broadcasts" },
        { status: 400 },
      )
    }

    const session = await createSession(creatorId, title, category, {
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
