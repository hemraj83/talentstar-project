import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import { cookies } from "next/headers"
import { videos } from "@/data/videos"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { getUploads, uploadedToTalentVideo, type UploadedVideo } from "@/lib/uploads"
import { parseCreatorTalentType, parseTalentCategory, toCategorySlug } from "@/lib/parseCategory"
import { normalizeSecondaryTags } from "@/lib/videoTags"
import { canCreatorUploadToday, recordSuccessfulUpload } from "@/lib/trustScoreStore"
import { buildVideoDNA } from "@/lib/contentDNA"
import { logGuardianActivity } from "@/lib/guardianControlStore"
import { saveVideo } from "@/lib/db"
import { CONTENT_ORIGIN_COOKIE } from "@/lib/contentOrigin"
import { evaluateAiUploadSafety } from "@/lib/aiContentSafety"
import { generateThumbnail } from "@/lib/generateThumbnail"

/** Separate disk layout from real uploads (`public/uploads/videos`). */
const AI_VIDEOS_DIR = path.join(process.cwd(), "public", "uploads", "ai", "videos")
const AI_THUMBS_DIR = path.join(process.cwd(), "public", "uploads", "ai", "thumbnails")

const MAX_VIDEO_MB = 100
const MAX_THUMB_MB = 5

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies()
    if (cookieStore.get(CONTENT_ORIGIN_COOKIE)?.value !== "ai") {
      return NextResponse.json(
        {
          error:
            "AI Creator Studio is only available after you choose AI Generated Content on the Upload page.",
          code: "AI_STUDIO_GATE",
        },
        { status: 403 },
      )
    }

    const formData = await request.formData()
    const videoFile = formData.get("video") as File | null
    const title = (formData.get("title") as string)?.trim()
    const description = (formData.get("description") as string)?.trim() ?? ""
    const thumbFile = formData.get("thumbnail") as File | null
    const categoryRaw = (formData.get("category") as string) ?? ""
    const secondaryRaw = ((formData.get("secondaryTags") as string) ?? "").trim()
    const durationRaw = formData.get("durationSeconds") as string | null
    const creatorIdRaw = (formData.get("creatorId") as string | null)?.trim() || "c1"
    const disclosureAcknowledged =
      (formData.get("aiDisclosureAccepted") as string | null)?.trim() === "true"

    if (!videoFile?.size || !title) {
      return NextResponse.json(
        { error: "Video file and title are required." },
        { status: 400 },
      )
    }

    const videoExt = path.extname(videoFile.name).toLowerCase()
    if (![".mp4", ".webm", ".mov"].includes(videoExt)) {
      return NextResponse.json(
        { error: "Video must be .mp4, .webm, or .mov" },
        { status: 400 },
      )
    }

    if (videoFile.size > MAX_VIDEO_MB * 1024 * 1024) {
      return NextResponse.json(
        { error: `Video must be under ${MAX_VIDEO_MB}MB` },
        { status: 400 },
      )
    }

    const safety = evaluateAiUploadSafety({
      title,
      description,
      disclosureAcknowledged,
      fileName: videoFile.name,
    })
    if (!safety.ok) {
      await logGuardianActivity({
        userId: creatorIdRaw,
        type: "ai_safety_block",
        severity:
          safety.code === "AI_SAFETY_DEEPFAKE" || safety.code === "AI_SAFETY_HARMFUL"
            ? "high"
            : "medium",
        detail: `${safety.code}: ${safety.message}`,
      }).catch(() => {})
      return NextResponse.json(
        { error: safety.message, code: safety.code },
        { status: 400 },
      )
    }

    const existing = await getUploads()
    const mergedForTrust = await applyEngagementToVideos([
      ...existing.map(uploadedToTalentVideo),
      ...videos,
    ])
    const slot = await canCreatorUploadToday(creatorIdRaw, mergedForTrust)
    if (!slot.allowed) {
      return NextResponse.json(
        {
          error: `Daily upload limit reached for this account (${slot.max}/day at your Trust Score).`,
          trustScore: slot.trustScore,
          maxUploadsPerDay: slot.max,
          code: "TRUST_UPLOAD_CAP",
        },
        { status: 429 },
      )
    }

    const buffer = Buffer.from(await videoFile.arrayBuffer())
    const parsedDuration =
      typeof durationRaw === "string" && durationRaw.length ? Number(durationRaw) : undefined
    const dna = buildVideoDNA(buffer, parsedDuration)

    await fs.mkdir(AI_VIDEOS_DIR, { recursive: true })
    await fs.mkdir(AI_THUMBS_DIR, { recursive: true })

    const id = `ai-upload-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    const videoFilename = `${id}${videoExt}`
    const videoPath = path.join(AI_VIDEOS_DIR, videoFilename)
    await fs.writeFile(videoPath, buffer)
    const videoUrl = `/uploads/ai/videos/${videoFilename}`

    let thumbnailUrl = ""
    if (thumbFile?.size) {
      const thumbSizeMB = thumbFile.size / (1024 * 1024)
      if (thumbSizeMB <= MAX_THUMB_MB) {
        const thumbExt = path.extname(thumbFile.name).toLowerCase() || ".jpg"
        const thumbFilename = `${id}-thumb${thumbExt}`
        const thumbPath = path.join(AI_THUMBS_DIR, thumbFilename)
        await fs.writeFile(thumbPath, Buffer.from(await thumbFile.arrayBuffer()))
        thumbnailUrl = `/uploads/ai/thumbnails/${thumbFilename}`
      }
    }
    if (!thumbnailUrl) {
      const generated = await generateThumbnail(
        videoPath,
        AI_THUMBS_DIR,
        id,
        `/uploads/ai/thumbnails/${id}.png`,
      )
      if (generated) thumbnailUrl = generated
    }

    const primaryCat = parseTalentCategory(categoryRaw) ?? toCategorySlug(categoryRaw)
    const secondaryParsed = secondaryRaw
      .split(/[,;]+/)
      .map((x) => x.trim())
      .map((x) => parseCreatorTalentType(x))
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
    const secondaryTags = normalizeSecondaryTags(primaryCat, secondaryParsed)

    const entry: UploadedVideo = {
      id,
      title,
      description,
      videoUrl,
      thumbnailUrl,
      creatorId: creatorIdRaw,
      contentOrigin: "ai_generated",
      contentHash: dna.sha256,
      contentSimHash: dna.simHash64Hex,
      category: primaryCat,
      secondaryTags: secondaryTags.length ? secondaryTags : undefined,
      durationSeconds:
        typeof durationRaw === "string" && durationRaw.length ? Number(durationRaw) : undefined,
      createdAt: new Date().toISOString(),
    }

    await saveVideo(entry)
    await recordSuccessfulUpload(creatorIdRaw)
    await logGuardianActivity({
      userId: creatorIdRaw,
      type: "ai_studio_publish",
      severity: "low",
      detail: id,
    }).catch(() => {})

    return NextResponse.json({
      id: entry.id,
      title: entry.title,
      description: entry.description,
      videoUrl: entry.videoUrl,
      thumbnailUrl: entry.thumbnailUrl,
      category: entry.category ?? "unique",
      durationSeconds: entry.durationSeconds ?? 0,
      creatorId: creatorIdRaw,
      contentOrigin: "ai_generated",
      trustScore: slot.trustScore,
      uploadsRemainingToday: slot.remaining,
    })
  } catch (err) {
    console.error("AI upload error:", err)
    return NextResponse.json(
      { error: "AI publish failed. Please try again." },
      { status: 500 },
    )
  }
}
