import { requireAuthenticatedUser, type AuthenticatedUser } from "@/lib/auth/getAuthenticatedUser"
import { jsonError } from "@/lib/errorHandler"
import { type AppRole, requireAppRole, resolveUserRole } from "@/lib/auth/roles"

export type AuthContext = AuthenticatedUser & { role: AppRole }

export async function requireAuthContext(request: Request): Promise<AuthContext | Response> {
  const auth = await requireAuthenticatedUser(request)
  if (auth instanceof Response) return auth
  return { ...auth, role: resolveUserRole(auth.userId) }
}

export function requireRoles(auth: AuthContext, allowed: AppRole[]): Response | null {
  const gate = requireAppRole(auth.role, allowed)
  if (!gate.ok) {
    return jsonError("Forbidden", 403, "FORBIDDEN")
  }
  return null
}
