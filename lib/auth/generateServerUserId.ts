import { randomBytes } from "node:crypto"

/** Server-issued anonymous subject for JWT `sub` (never trust client-supplied ids). */
export function generateServerUserId(): string {
  return `u_${randomBytes(16).toString("hex")}`
}
