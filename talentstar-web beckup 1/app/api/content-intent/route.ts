import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { CONTENT_ORIGIN_COOKIE } from "@/lib/contentOrigin"

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
  secure: process.env.NODE_ENV === "production",
}

export async function GET() {
  const cookieStore = await cookies()
  const v = cookieStore.get(CONTENT_ORIGIN_COOKIE)?.value
  const origin = v === "ai" || v === "real" ? v : null
  return NextResponse.json({ origin })
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { origin?: string }
  const origin = body.origin
  if (origin !== "real" && origin !== "ai") {
    return NextResponse.json({ error: "origin must be 'real' or 'ai'" }, { status: 400 })
  }
  const cookieStore = await cookies()
  cookieStore.set(CONTENT_ORIGIN_COOKIE, origin, COOKIE_OPTS)
  return NextResponse.json({ ok: true, origin })
}

export async function DELETE() {
  const cookieStore = await cookies()
  cookieStore.delete(CONTENT_ORIGIN_COOKIE)
  return NextResponse.json({ ok: true })
}
