import { jsonSuccess } from "@/lib/errorHandler"
import { logApiError } from "@/lib/api"
import { requireAuthContext } from "@/lib/auth/authContext"
import { signWsToken, WS_TTL_SEC } from "@/lib/auth/jwtTokens"
import { parseJsonBody } from "@/lib/api/parseJsonBody"
import { wsTokenRequestSchema } from "@/lib/schemas/wsToken"

/** Short-lived JWT for WebSocket upgrade; clients must not send `userId` in the WS URL. */
export async function POST(request: Request) {
  try {
    const auth = await requireAuthContext(request)
    if (auth instanceof Response) return auth

    const parsed = await parseJsonBody(request, wsTokenRequestSchema)
    if (!parsed.ok) return parsed.response
    void parsed.data.purpose

    const token = await signWsToken(auth.userId)
    return jsonSuccess({ token, expiresIn: WS_TTL_SEC })
  } catch (e) {
    logApiError(e, { route: "/api/auth/ws-token" })
    return Response.json({ success: false, error: "Failed", code: "INTERNAL" }, { status: 500 })
  }
}
