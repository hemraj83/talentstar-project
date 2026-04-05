// ⚠️ UNUSED / EXTERNAL API
// verify before deletion

import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { FieldValue } from "firebase-admin/firestore"
import { getDb } from "@/lib/firestore"
import { getFirebaseAdminAuth } from "@/lib/firebase/admin"

function usernameFromEmail(email: string | undefined | null): string {
  const local = String(email ?? "").split("@")[0]?.trim()
  return local ? local : "user"
}

/**
 * Creates a `users/{uid}` Firestore document if missing.
 * Authorization: `Authorization: Bearer <Firebase ID token>`
 */
export async function POST(req: NextRequest) {
  try {
    const header = req.headers.get("authorization") ?? ""
    const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : ""

    if (!token) {
      return NextResponse.json({ success: false, error: "No token" }, { status: 401 })
    }

    const decoded = await getFirebaseAdminAuth().verifyIdToken(token, true)

    const uid = decoded.uid
    const email = decoded.email ?? ""
    const name = decoded.name ?? "User"

    const db = getDb()
    const userRef = db.collection("users").doc(uid)
    const snap = await userRef.get()

    if (!snap.exists) {
      await userRef.set({
        email,
        name,
        username: usernameFromEmail(email),
        coins: 0,
        creatorEarnings: 0,
        referralEarnings: 0,
        referralCode: "",
        referredBy: null,
        createdAt: FieldValue.serverTimestamp(),
      })
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ success: false, error: "Failed" }, { status: 500 })
  }
}

