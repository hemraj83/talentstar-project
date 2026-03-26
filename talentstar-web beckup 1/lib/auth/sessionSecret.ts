/**
 * JWT signing secret and issuer for TalentStar session tokens.
 * Requires SESSION_SECRET in environment (min 32 chars for HS256).
 */
const SESSION_SECRET = process.env.SESSION_SECRET

export const JWT_ISSUER = "talentstar"

function getSecretBytes(): Uint8Array {
  const raw = SESSION_SECRET
  if (!raw || raw.length < 32) {
    throw new Error("SESSION_SECRET must be set (min 32 chars) for JWT signing")
  }
  return new TextEncoder().encode(raw)
}

/**
 * Returns the secret key for jose SignJWT/jwtVerify (HS256).
 * Must be called at runtime (not at module load) so env is available.
 */
export function getSessionSecretKey(): Uint8Array {
  return getSecretBytes()
}
