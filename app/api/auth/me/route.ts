import { jsonSuccess } from "@/lib/errorHandler"
import { logApiError } from "@/lib/api"
import { requireAuthContext } from "@/lib/auth/authContext"

/** Identity + profile from verified access JWT (httpOnly); never trust client-supplied ids. */
export async function GET(request: Request) {
  try {
    const auth = await requireAuthContext(request)
    if (auth instanceof Response) return auth
    const p = auth.profile
    return jsonSuccess({
      userId: auth.userId,
      role: auth.role,
      provider: p?.provider ?? "anonymous",
      email: p?.email ?? null,
      name: p?.name ?? null,
      picture: p?.picture ?? null,
    })
  } catch (e) {
    logApiError(e, { route: "GET /api/auth/me" })
    return Response.json({ success: false, error: "Failed", code: "INTERNAL" }, { status: 500 })
  }
}
