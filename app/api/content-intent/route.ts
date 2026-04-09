import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { CONTENT_UPLOAD_TYPE_COOKIE } from "@/lib/contentUploadCookie"

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
  secure: process.env.NODE_ENV === "production",
}

export type UploadContentTypeCookie = "solo" | "group" | "ai"

function parseCookieValue(v: string | undefined): UploadContentTypeCookie | null {
  if (v === "solo" || v === "group" || v === "ai") return v
  if (v === "real") return "solo"
  return null
}

/** Current upload path: solo, group, or AI studio. */
export async function GET() {
  const cookieStore = await cookies()
  const v = parseCookieValue(cookieStore.get(CONTENT_UPLOAD_TYPE_COOKIE)?.value)
  return NextResponse.json({ contentType: v })
}

/**
 * Legacy clients may still POST { origin: "real" | "ai" }.
 * Preferred: { contentType: "solo" | "group" | "ai" }.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    contentType?: string
    origin?: string
  }

  let next: UploadContentTypeCookie | null = null
  if (body.contentType === "solo" || body.contentType === "group" || body.contentType === "ai") {
    next = body.contentType
  } else if (body.origin === "ai") {
    next = "ai"
  } else if (body.origin === "real") {
    next = "solo"
  }

  if (!next) {
    return NextResponse.json(
      { error: "contentType must be 'solo', 'group', or 'ai' (or legacy origin 'real'|'ai')" },
      { status: 400 },
    )
  }

  const cookieStore = await cookies()
  cookieStore.set(CONTENT_UPLOAD_TYPE_COOKIE, next, COOKIE_OPTS)
  return NextResponse.json({ ok: true, contentType: next })
}

export async function DELETE() {
  const cookieStore = await cookies()
  cookieStore.delete(CONTENT_UPLOAD_TYPE_COOKIE)
  return NextResponse.json({ ok: true })
}
