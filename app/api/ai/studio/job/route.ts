import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { CONTENT_UPLOAD_TYPE_COOKIE } from "@/lib/contentUploadCookie"
import { enqueueAiStudioJob, type AiStudioJobType } from "@/lib/aiStudioJobs"

const TYPES: AiStudioJobType[] = [
  "video_generation",
  "voice_clone",
  "avatar_performance",
  "comedy_generator",
  "live_battle",
  "auto_performance",
]

export async function POST(request: Request) {
  const cookieStore = await cookies()
  if (cookieStore.get(CONTENT_UPLOAD_TYPE_COOKIE)?.value !== "ai") {
    return NextResponse.json(
      { error: "AI studio jobs require AI Generated Content intent." },
      { status: 403 },
    )
  }

  const body = (await request.json().catch(() => ({}))) as {
    type?: string
    creatorId?: string
    payload?: Record<string, unknown>
  }

  const type = body.type as AiStudioJobType | undefined
  if (!type || !TYPES.includes(type)) {
    return NextResponse.json({ error: "Invalid job type" }, { status: 400 })
  }

  const creatorId = (body.creatorId ?? "c1").trim() || "c1"
  const payload = body.payload && typeof body.payload === "object" ? body.payload : {}

  const job = await enqueueAiStudioJob({
    type,
    creatorId,
    payload,
  })

  return NextResponse.json({
    jobId: job.id,
    status: job.status,
    type: job.type,
    message: "Queued for AI processing pipeline (dev stub).",
  })
}
