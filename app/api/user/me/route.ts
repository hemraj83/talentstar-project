import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { getDb } from "@/lib/firestore"
import { getFirebaseAdminAuth } from "@/lib/firebase/admin"

export async function GET(req: NextRequest) {
  try {
    const header = req.headers.get("authorization") ?? ""
    const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : ""

    if (!token) {
      return NextResponse.json({ success: false, error: "No token" }, { status: 401 })
    }

    const decoded = await getFirebaseAdminAuth().verifyIdToken(token, true)
    const db = getDb()
    const snap = await db.collection("users").doc(decoded.uid).get()

    return NextResponse.json({ success: true, user: snap.exists ? snap.data() : null })
  } catch {
    return NextResponse.json({ success: false, error: "Failed" }, { status: 500 })
  }
}

