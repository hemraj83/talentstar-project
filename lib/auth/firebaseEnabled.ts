/**
 * Server-side: Firebase Auth is considered enabled when the client project id is set
 * and Admin SDK can be initialized (service account JSON or ADC).
 */
export function isFirebaseAuthEnabled(): boolean {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim()
  if (!projectId) return false
  const pk = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n")
  if (
    process.env.FIREBASE_PROJECT_ID?.trim() &&
    process.env.FIREBASE_CLIENT_EMAIL?.trim() &&
    pk
  ) {
    return true
  }
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) return true
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) return true
  return false
}
