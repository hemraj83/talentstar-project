import { NextResponse } from "next/server"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { normalizeTalentVideos } from "@/lib/normalizeTalentVideo"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const uid = (searchParams.get("uid") ?? "").trim()
  const limit = Math.min(30, Math.max(1, Number(searchParams.get("limit")) || 12))
  const offset = Math.max(0, Number(searchParams.get("offset")) || 0)

  if (!uid) {
    return NextResponse.json({ videos: [], nextOffset: null }, { status: 400 })
  }

  const uploads = await getUploads()
  const filtered = uploads
    .filter((v) => (v.uid ?? v.creatorId) === uid)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

  const page = filtered.slice(offset, offset + limit)
  const out = normalizeTalentVideos(page.map(uploadedToTalentVideo))
  const nextOffset = offset + page.length < filtered.length ? offset + page.length : null

  return NextResponse.json({ videos: out, nextOffset })
}

