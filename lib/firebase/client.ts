"use client"

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app"
import { getAuth, type Auth } from "firebase/auth"
import { getFirestore, type Firestore } from "firebase/firestore"

const cfg = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.messagingSenderId && cfg.appId,
  )
}

export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseClientConfigured()) {
    throw new Error("NEXT_PUBLIC_FIREBASE_* env vars are not set")
  }
  if (!getApps().length) {
    initializeApp({
      apiKey: cfg.apiKey!,
      authDomain: cfg.authDomain!,
      projectId: cfg.projectId!,
      storageBucket: cfg.storageBucket,
      messagingSenderId: cfg.messagingSenderId!,
      appId: cfg.appId!,
    })
  }
  return getApp()
}

export function getClientAuth(): Auth {
  return getAuth(getFirebaseApp())
}

let firestoreInstance: Firestore | null = null

/** Firestore client (browser). Call only when `isFirebaseClientConfigured()` is true. */
export function getClientFirestore(): Firestore {
  if (!firestoreInstance) {
    firestoreInstance = getFirestore(getFirebaseApp())
  }
  return firestoreInstance
}
