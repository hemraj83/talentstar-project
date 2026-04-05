import "server-only"

import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
} from "firebase-admin/app"
import { getAuth, type Auth } from "firebase-admin/auth"

const firebaseAdminConfig = {
  projectId: process.env.FIREBASE_PROJECT_ID,
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
}

function initApp(): App {
  const existing = getApps()[0]
  if (existing) return existing

  const { projectId, clientEmail, privateKey } = firebaseAdminConfig
  if (projectId && clientEmail && privateKey) {
    return initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    })
  }

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()
  if (raw) {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return initializeApp({
      credential: cert(parsed as Parameters<typeof cert>[0]),
    })
  }

  return initializeApp({ credential: applicationDefault() })
}

export function getFirebaseAdminApp(): App {
  return initApp()
}

export function getFirebaseAdminAuth(): Auth {
  return getAuth(getFirebaseAdminApp())
}
