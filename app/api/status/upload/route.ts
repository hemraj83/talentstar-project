import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import { apiError, logApiError } from "@/lib/api"
import { createStatus, parseCategoryTag, parseStatusType } from "@/lib/statusStore"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { statusUploadFormSchema } from "@/lib/schemas/statusUploadForm"
import { zodErrorMessage } from "@/lib/zodErrorMessage"

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth
    const userId = auth.userId
    const formData = await request.formData()

    const fields = statusUploadFormSchema.safeParse({
      caption: String(formData.get("caption") ?? "").trim(),
      categoryTag: String(formData.get("categoryTag") ?? "").trim() || undefined,
    })
    if (!fields.success) return apiError(zodErrorMessage(fields.error), 400)
    const caption = fields.data.caption
    const categoryTag = parseCategoryTag(fields.data.categoryTag) ?? "daily"
    const file = formData.get("media") as unknown as File | null

    if (!file) return apiError("media file is required")

    const mime = file.type || ""
    const type = parseStatusType(mime || file.name)

    const ext = path.extname(file.name || "").toLowerCase() || (type === "video" ? ".mp4" : ".png")
    const id = `stmedia_${Date.now()}_${Math.random().toString(36).slice(2, 9)}${ext}`

    const uploadsDir = path.join(process.cwd(), "public", "statuses")
    await fs.mkdir(uploadsDir, { recursive: true })

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const diskPath = path.join(uploadsDir, id)
    await fs.writeFile(diskPath, buffer)

    const mediaUrl = `/statuses/${id}`

    const created = await createStatus({
      userId,
      mediaUrl,
      type,
      caption,
      categoryTag,
    })

    return NextResponse.json({ status: created })
  } catch (e) {
    logApiError(e, { route: "/api/status/upload" })
    return apiError("Status upload failed", 500)
  }
}

