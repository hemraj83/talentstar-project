"use client"

import { type User } from "firebase/auth"
import { doc, serverTimestamp, setDoc } from "firebase/firestore"
import { getClientFirestore } from "@/lib/firebase/client"

function defaultUsernameFromEmail(email: string): string {
  const local = email.trim().split("@")[0] ?? ""
  return local.length > 0 ? local : "user"
}

/**
 * Creates `users/{uid}` after email/password signup.
 * Requires Firestore rules that allow the signed-in user to create their own document.
 */
export async function createUserDocumentOnSignup(user: User, email: string): Promise<void> {
  const db = getClientFirestore()
  const ref = doc(db, "users", user.uid)
  await setDoc(ref, {
    uid: user.uid,
    email,
    username: defaultUsernameFromEmail(email),
    profilePic: "",
    followers: [],
    following: [],
    createdAt: serverTimestamp(),
  })
}
