import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import { videos } from "@/data/videos"
import { applyEngagementToVideos } from "@/lib/videoEngagement"
import { saveVideo } from "@/lib/db"
import { getUploads, uploadedToTalentVideo, type UploadedVideo } from "@/lib/uploads"
import { parseCreatorTalentType, parseTalentCategory, toCategorySlug } from "@/lib/parseCategory"
import { normalizeSecondaryTags } from "@/lib/videoTags"
import {
  canCreatorUploadToday,
  recordDuplicateFlag,
  recordSuccessfulUpload,
} from "@/lib/trustScoreStore"
import { analyzeIncomingUploadDNA, recordSuspiciousUpload, saveUploadDNA } from "@/lib/contentDNAStore"
import { buildVideoDNA } from "@/lib/contentDNA"
import { createGuardianAlert, logGuardianActivity } from "@/lib/guardianControlStore"
import { generateThumbnail } from "@/lib/generateThumbnail"
import { requireAuthContext, requireRoles } from "@/lib/auth/authContext"
import { uploadFormMetaSchema } from "@/lib/schemas/uploadFormMeta"
import { jsonError } from "@/lib/errorHandler"
import { zodErrorMessage } from "@/lib/zodErrorMessage"
import { getDb } from "@/lib/firestore"

const VIDEOS_DIR = path.join(process.cwd(), "public", "uploads", "videos")
const THUMBS_DIR = path.join(process.cwd(), "public", "uploads", "thumbnails")

const MAX_VIDEO_MB = 100
const MAX_THUMB_MB = 5

export async function POST(request: Request) {
  try {
    const auth = await requireAuthContext(request)
    if (auth instanceof Response) return auth
    const forbidden = requireRoles(auth, ["admin", "creator"])
    if (forbidden) return forbidden

    const formData = await request.formData()
    const videoFile = formData.get("video") as File | null
    const thumbFile = formData.get("thumbnail") as File | null

    const metaRaw = {
      title: String(formData.get("title") ?? "").trim(),
      description: String(formData.get("description") ?? "").trim(),
      category: String(formData.get("category") ?? ""),
      secondaryTags: String(formData.get("secondaryTags") ?? "").trim(),
      durationSeconds: formData.get("durationSeconds") as string | null,
      contentType: String(formData.get("contentType") ?? "").trim(),
    }
    const metaParsed = uploadFormMetaSchema.safeParse(metaRaw)
    if (!metaParsed.success) {
      return jsonError(zodErrorMessage(metaParsed.error), 400, "VALIDATION")
    }
    const meta = metaParsed.data
    const title = meta.title
    const description = meta.description
    const categoryRaw = meta.category
    const secondaryRaw = meta.secondaryTags
    const durationRaw = meta.durationSeconds
    const creatorIdRaw = auth.userId
    let creatorUsername = "creator"
    let creatorProfilePic = ""
    try {
      const userSnap = await getDb().collection("users").doc(creatorIdRaw).get()
      if (userSnap.exists) {
        const d = userSnap.data() as { username?: string; profilePic?: string }
        creatorUsername = (d.username ?? creatorUsername).trim() || "creator"
        creatorProfilePic = (d.profilePic ?? "").trim()
      }
    } catch {
      /* keep fallback creator snapshot */
    }

    if (!videoFile?.size || !title) {
      return NextResponse.json(
        { error: "Video file and title are required." },
        { status: 400 }
      )
    }

    const videoExt = path.extname(videoFile.name).toLowerCase()
    if (![".mp4", ".webm", ".mov"].includes(videoExt)) {
      return NextResponse.json(
        { error: "Video must be .mp4, .webm, or .mov" },
        { status: 400 }
      )
    }

    if (videoFile.size > MAX_VIDEO_MB * 1024 * 1024) {
      return NextResponse.json(
        { error: `Video must be under ${MAX_VIDEO_MB}MB` },
        { status: 400 }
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
          error: `Daily upload limit reached for this account (${slot.max}/day at your Trust Score). Improve trust with face verification, retention, and positive engagement.`,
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
    const dnaResult = await analyzeIncomingUploadDNA({
      creatorId: creatorIdRaw,
      title,
      dna,
    })
    if (dnaResult.suspicious && dnaResult.matchedVideoId && dnaResult.matchedCreatorId && dnaResult.suspiciousReason) {
      await recordSuspiciousUpload({
        creatorId: creatorIdRaw,
        incomingTitle: title,
        matchedVideoId: dnaResult.matchedVideoId,
        matchedCreatorId: dnaResult.matchedCreatorId,
        reason: dnaResult.suspiciousReason,
      }).catch(() => {})
      await createGuardianAlert({
        childId: creatorIdRaw,
        type: "content_theft",
        severity: "high",
        message: "Suspicious upload pattern detected by Guardian AI.",
      }).catch(() => {})
      await logGuardianActivity({
        userId: creatorIdRaw,
        type: "suspicious_upload_flagged",
        severity: "high",
        detail: `${dnaResult.suspiciousReason} vs ${dnaResult.matchedVideoId}`,
      }).catch(() => {})
    }
    if (dnaResult.blocked) {
      await recordDuplicateFlag(creatorIdRaw, 1).catch(() => {})
      return NextResponse.json(
        {
          error:
            dnaResult.reason === "duplicate_repost"
              ? "Guardian AI blocked this upload: duplicate repost detected."
              : "Guardian AI blocked this upload: modified repost detected.",
          code: "CONTENT_DNA_REPOST_BLOCKED",
          matchedVideoId: dnaResult.matchedVideoId,
        },
        { status: 409 },
      )
    }

    await fs.mkdir(VIDEOS_DIR, { recursive: true })
    await fs.mkdir(THUMBS_DIR, { recursive: true })

    const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    const videoFilename = `${id}${videoExt}`
    const videoPath = path.join(VIDEOS_DIR, videoFilename)
    await fs.writeFile(videoPath, buffer)
    const videoUrl = `/uploads/videos/${videoFilename}`

    let thumbnailUrl = ""
    if (thumbFile?.size) {
      const thumbSizeMB = thumbFile.size / (1024 * 1024)
      if (thumbSizeMB <= MAX_THUMB_MB) {
        const thumbExt = path.extname(thumbFile.name).toLowerCase() || ".jpg"
        const thumbFilename = `${id}-thumb${thumbExt}`
        const thumbPath = path.join(THUMBS_DIR, thumbFilename)
        await fs.writeFile(thumbPath, Buffer.from(await thumbFile.arrayBuffer()))
        thumbnailUrl = `/uploads/thumbnails/${thumbFilename}`
      }
    }
    if (!thumbnailUrl) {
      const generated = await generateThumbnail(
        videoPath,
        THUMBS_DIR,
        id,
        `/uploads/thumbnails/${id}.png`,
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

    const humanType = meta.contentType === "group" ? "group" : "solo"

    const entry: UploadedVideo = {
      id,
      uid: creatorIdRaw,
      username: creatorUsername,
      userProfilePic: creatorProfilePic,
      title,
      description,
      videoUrl,
      thumbnailUrl,
      creatorId: creatorIdRaw,
      contentOrigin: "real",
      contentType: humanType,
      likes: [],
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      views: 0,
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
    await saveUploadDNA({
      videoId: id,
      creatorId: creatorIdRaw,
      title,
      dna,
    }).catch(() => {})
    await logGuardianActivity({
      userId: creatorIdRaw,
      type: "upload_published",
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
      trustScore: slot.trustScore,
      uploadsRemainingToday: slot.remaining,
    })
  } catch (err) {
    console.error("Upload error:", err)
    return NextResponse.json(
      { error: "Upload failed. Please try again." },
      { status: 500 }
    )
  }
}
