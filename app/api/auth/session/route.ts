import { sessionBootstrapSchema } from "@/lib/schemas/authSession"
import { signAccessToken, signRefreshToken, appendSessionCookies, clearSessionCookies } from "@/lib/auth/jwtTokens"
import { jsonError, jsonSuccess } from "@/lib/errorHandler"
import { logApiError } from "@/lib/api"
import { consumeAuthBootstrapRate } from "@/lib/rateLimit"
import { zodErrorMessage } from "@/lib/zodErrorMessage"

/**
 * Bind client-generated anonymous id to httpOnly JWT cookies.
 * This is the **only** API that accepts `userId` from the client.
 */
export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "local"
    const rl = consumeAuthBootstrapRate(ip)
    if (!rl.allowed) {
      return jsonError("Too many session attempts", 429, "RATE_LIMIT")
    }

    const body = (await request.json()) as unknown
    const parsed = sessionBootstrapSchema.safeParse(body)
    if (!parsed.success) {
      const msg = zodErrorMessage(parsed.error)
      return jsonError(msg, 400, "VALIDATION")
    }

    const { userId } = parsed.data
    const [access, refresh] = await Promise.all([
      signAccessToken(userId),
      signRefreshToken(userId),
    ])
    const res = jsonSuccess({ userId })
    appendSessionCookies(res, access, refresh)
    return res
  } catch (e) {
    if (e instanceof Error && e.message.includes("SESSION_SECRET")) {
      return jsonError("Server misconfiguration", 503, "CONFIG")
    }
    logApiError(e, { route: "/api/auth/session" })
    return jsonError("Session failed", 500)
  }
}

export async function DELETE() {
  const res = jsonSuccess({ ok: true })
  clearSessionCookies(res)
  return res
}
