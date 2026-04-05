export type AppRole = "admin" | "creator" | "user"

function parseEnvIds(key: string): string[] {
  const raw = process.env[key]
  if (!raw?.trim()) return []
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
}

/**
 * RBAC from env lists + optional strict mode for production.
 * - admin: TALENTSTAR_ADMIN_USER_IDS (JWT `sub` / userId)
 * - creator: TALENTSTAR_CREATOR_USER_IDS when TALENTSTAR_STRICT_ROLES=true; otherwise any non-admin is creator-capable (dev/staging).
 */
export function resolveUserRole(userId: string): AppRole {
  const admins = parseEnvIds("TALENTSTAR_ADMIN_USER_IDS")
  if (admins.includes(userId)) return "admin"

  const strict = process.env.TALENTSTAR_STRICT_ROLES === "true"
  const creators = parseEnvIds("TALENTSTAR_CREATOR_USER_IDS")

  if (strict) {
    return creators.includes(userId) ? "creator" : "user"
  }

  if (creators.length === 0 || creators.includes(userId)) return "creator"
  return "user"
}

export function roleMeetsMinimum(role: AppRole, minimum: AppRole): boolean {
  const order: Record<AppRole, number> = { user: 0, creator: 1, admin: 2 }
  return order[role] >= order[minimum]
}

export function requireAppRole(
  role: AppRole,
  allowed: AppRole[],
): { ok: true } | { ok: false; code: "FORBIDDEN" } {
  if (!allowed.includes(role)) return { ok: false, code: "FORBIDDEN" }
  return { ok: true }
}
