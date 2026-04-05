import { NextResponse } from "next/server"
import { requireAuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { getDb } from "@/lib/firestore"
import { getUploads, uploadedToTalentVideo } from "@/lib/uploads"
import { normalizeTalentVideos } from "@/lib/normalizeTalentVideo"

export async function GET(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (auth instanceof Response) return auth

    const { searchParams } = new URL(request.url)
    const limit = Math.min(24, Math.max(1, Number(searchParams.get("limit")) || 12))
    const offset = Math.max(0, Number(searchParams.get("offset")) || 0)

    const followingSnap = await getDb()
      .collection("users")
      .doc(auth.userId)
      .collection("following")
      .get()
    const followingIds = new Set(followingSnap.docs.map((d) => d.id))

    if (followingIds.size === 0) {
      return NextResponse.json({ videos: [], nextOffset: null })
    }

    const uploads = await getUploads()
    const filtered = uploads
      .filter((v) => {
        const owner = v.uid ?? v.creatorId
        return owner ? followingIds.has(owner) : false
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))

    const page = filtered.slice(offset, offset + limit)
    const out = normalizeTalentVideos(page.map(uploadedToTalentVideo))
    const nextOffset = offset + page.length < filtered.length ? offset + page.length : null
    return NextResponse.json({ videos: out, nextOffset })
  } catch {
    return NextResponse.json({ videos: [], nextOffset: null }, { status: 200 })
  }
}

