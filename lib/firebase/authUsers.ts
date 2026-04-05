"use client"

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth"
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  runTransaction,
  setDoc,
  serverTimestamp,
  type Firestore,
  type DocumentReference,
  where,
} from "firebase/firestore"
import { getClientAuth, getClientFirestore } from "@/lib/firebase/client"

let signupInFlight: Promise<unknown> | null = null

function safeUsername(raw: string) {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9._]/g, "")
  return cleaned.slice(0, 24) || "user"
}

function digits4(): string {
  const n = Math.floor(Math.random() * 10_000)
  return String(n).padStart(4, "0")
}

function referralFromUsername(username: string) {
  return `${username.toUpperCase()}${digits4()}`
}

function authErrorMessage(err: unknown): string | null {
  if (!err || typeof err !== "object") return null
  const code = (err as { code?: unknown }).code
  if (typeof code !== "string") return null
  if (code === "auth/email-already-in-use") return "An account already exists with this email."
  if (code === "auth/invalid-email") return "Please enter a valid email address."
  if (code === "auth/weak-password") return "Password is too weak. Use a stronger password."
  return null
}

async function findReferrerUidByCode(db: Firestore, referralCodeProvided: string) {
  const code = referralCodeProvided.trim().toUpperCase()
  if (!code) return null
  const usersCol = collection(db, "users")
  const snap = await getDocs(query(usersCol, where("referralCode", "==", code), limit(1)))
  if (snap.empty) return null
  return snap.docs[0]!.id
}

export async function ensureUserDoc(uid: string) {
  const id = uid.trim()
  if (!id) return
  const db = getClientFirestore()
  const userRef = doc(db, "users", id)
  const snap = await getDoc(userRef)
  if (snap.exists()) {
    // Do not overwrite existing user data (coins/earnings/etc).
    return
  }
  await setDoc(userRef, {
    uid: id,
    coins: 1000,
    creatorEarnings: 0,
    referralEarnings: 0,
    followersCount: 0,
    followingCount: 0,
    createdAt: serverTimestamp(),
  })
}

export async function loginUser(email: string, password: string) {
  const addr = email.trim()
  const cred = await signInWithEmailAndPassword(getClientAuth(), addr, password)
  await ensureUserDoc(cred.user.uid)
  return cred
}

export async function signupUser(
  email: string,
  password: string,
  username: string,
  name: string,
  referralCodeInput?: string,
) {
  if (signupInFlight) {
    try {
      await signupInFlight
    } catch {
      // ignore; new attempt can proceed
    }
  }

  const addr = email.trim()
  const uname = safeUsername(username)
  const fullName = name.trim()
  const referralCodeProvided = referralCodeInput?.trim().toUpperCase() || ""

  const auth = getClientAuth()
  const db = getClientFirestore()
  const usersCol = collection(db, "users")

  let cred: Awaited<ReturnType<typeof createUserWithEmailAndPassword>> | null = null
  try {
    const task = (async () => {
      // 1) Optional referral code lookup (preflight).
      //    (Final reward happens inside the Firestore transaction.)
      let referrerUid: string | null = null
      if (referralCodeProvided) {
        referrerUid = await findReferrerUidByCode(db, referralCodeProvided)
        if (!referrerUid) {
          throw new Error("INVALID_REFERRAL")
        }
      }

      // 2) Create Firebase Auth user (may throw auth/email-already-in-use etc).
      cred = await createUserWithEmailAndPassword(auth, addr, password)
      const uid = cred.user.uid
      const userRef = doc(db, "users", uid)

      // 3) Claim username + referralCode uniquely and write user doc atomically.
      //    Username uniqueness is guaranteed via `usernames/{username}` claim doc.
      const usernameClaimRef = doc(db, "usernames", uname)

      let referralCode = ""
      for (let attempt = 0; attempt < 30; attempt++) {
        const candidate = referralFromUsername(uname)
        const referralClaimRef = doc(db, "referralCodes", candidate)
        try {
          await runTransaction(db, async (tx) => {
            // READS first
            const existing = await tx.get(userRef)
            if (existing.exists()) {
              throw new Error("USER_ALREADY_EXISTS")
            }

            const [usernameClaimSnap, referralClaimSnap, referrerSnap] = await Promise.all([
              tx.get(usernameClaimRef),
              tx.get(referralClaimRef),
              referrerUid ? tx.get(doc(db, "users", referrerUid)) : Promise.resolve(null),
            ])
            if (usernameClaimSnap.exists()) throw new Error("USERNAME_TAKEN")
            if (referralClaimSnap.exists()) throw new Error("REFERRAL_CODE_TAKEN")
            if (referrerUid && !referrerSnap?.exists()) throw new Error("INVALID_REFERRAL")

            const startingCoins = 1000

            // WRITES after all reads
            tx.set(usernameClaimRef, { uid, createdAt: serverTimestamp() })
            tx.set(referralClaimRef, { uid, createdAt: serverTimestamp() })

            // Required fields: always saved.
            tx.set(userRef, {
              uid,
              email: addr,
              username: uname,
              name: fullName,
              coins: startingCoins,
              creatorEarnings: 0,
              referralEarnings: 0,
              referralCode: candidate,
              referredBy: referrerUid ?? "",
              profilePic: "",
              bio: "",
              followersCount: 0,
              followingCount: 0,
              isVerified: false,
              role: "user",
              createdAt: serverTimestamp(),
            })

            // Referral reward is transaction-safe.
            if (referrerUid) {
              const referrerRef = doc(db, "users", referrerUid)
              tx.update(referrerRef, { coins: increment(50) })
            }

            return { uid, referralCode: candidate, referredBy: referrerUid ?? "" }
          })

          referralCode = candidate
          await ensureUserDoc(uid)
          return cred
        } catch (e) {
          if (e instanceof Error && e.message === "REFERRAL_CODE_TAKEN") {
            // retry with new code
            continue
          }
          if (e instanceof Error && e.message === "USERNAME_TAKEN") {
            throw new Error("USERNAME_TAKEN")
          }
          throw e
        }
      }

      if (!referralCode) {
        throw new Error("Could not generate referral code")
      }

      return cred
    })()

    signupInFlight = task
    return await task
  } catch (err) {
    console.error("[signupUser] failed", err)

    // Best-effort cleanup intentionally skipped in client-only flow.
    const msg = authErrorMessage(err)
    if (msg) throw new Error(msg)
    if (err instanceof Error) {
      if (err.message === "USERNAME_TAKEN" || err.message === "Username already taken") {
        throw new Error("Username is already taken.")
      }
      if (err.message === "INVALID_REFERRAL" || err.message === "Invalid referral code") {
        throw new Error("Invalid referral code.")
      }
    }
    throw err
  } finally {
    if (signupInFlight) signupInFlight = null
  }
}

