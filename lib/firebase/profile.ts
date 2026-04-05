"use client"

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
  type Firestore,
} from "firebase/firestore"

export type UserProfileDoc = {
  uid: string
  email: string
  username: string
  name: string
  coins: number
  referralCode: string
  referredBy: string
  profilePic: string
  bio: string
  followersCount?: number
  followingCount?: number
  isVerified: boolean
  role: "user" | string
  createdAt?: unknown
}

const followStateCache = new Map<string, boolean>()
const followStateKey = (currentUid: string, targetUid: string) => `${currentUid}::${targetUid}`

export async function getUserByUsername(db: Firestore, username: string) {
  const snap = await getDocs(
    query(collection(db, "users"), where("username", "==", username), limit(1)),
  )
  if (snap.empty) return null
  const d = snap.docs[0]!
  return { id: d.id, data: d.data() as DocumentData as UserProfileDoc }
}

export async function getFollowState(db: Firestore, currentUid: string, targetUid: string) {
  const key = followStateKey(currentUid, targetUid)
  if (followStateCache.has(key)) return followStateCache.get(key) ?? false
  const followerRef = doc(db, "users", targetUid, "followers", currentUid)
  const snap = await getDoc(followerRef)
  const exists = snap.exists()
  followStateCache.set(key, exists)
  return exists
}

export async function followUser(db: Firestore, currentUid: string, targetUid: string) {
  const currentRef = doc(db, "users", currentUid)
  const targetRef = doc(db, "users", targetUid)
  const followerRef = doc(db, "users", targetUid, "followers", currentUid)
  const followingRef = doc(db, "users", currentUid, "following", targetUid)

  await runTransaction(db, async (tx) => {
    const [targetSnap, currentSnap, followerSnap, followingSnap] = await Promise.all([
      tx.get(targetRef),
      tx.get(currentRef),
      tx.get(followerRef),
      tx.get(followingRef),
    ])

    if (!targetSnap.exists() || !currentSnap.exists()) {
      throw new Error("Profile not found")
    }

    // Prevent duplicates (idempotent follow).
    if (followerSnap.exists() || followingSnap.exists()) {
      return
    }

    const targetCount = Number(targetSnap.data().followersCount ?? 0)
    const currentCount = Number(currentSnap.data().followingCount ?? 0)

    tx.set(followerRef, { createdAt: serverTimestamp() })
    tx.set(followingRef, { createdAt: serverTimestamp() })

    tx.update(targetRef, { followersCount: targetCount + 1 })
    tx.update(currentRef, { followingCount: currentCount + 1 })
  })
  followStateCache.set(followStateKey(currentUid, targetUid), true)
}

export async function unfollowUser(db: Firestore, currentUid: string, targetUid: string) {
  const currentRef = doc(db, "users", currentUid)
  const targetRef = doc(db, "users", targetUid)
  const followerRef = doc(db, "users", targetUid, "followers", currentUid)
  const followingRef = doc(db, "users", currentUid, "following", targetUid)

  await runTransaction(db, async (tx) => {
    const [targetSnap, currentSnap, followerSnap, followingSnap] = await Promise.all([
      tx.get(targetRef),
      tx.get(currentRef),
      tx.get(followerRef),
      tx.get(followingRef),
    ])

    if (!targetSnap.exists() || !currentSnap.exists()) {
      throw new Error("Profile not found")
    }

    // Prevent negative counts / duplicates.
    if (!followerSnap.exists() && !followingSnap.exists()) {
      return
    }

    const targetCount = Math.max(0, Number(targetSnap.data().followersCount ?? 0) - 1)
    const currentCount = Math.max(0, Number(currentSnap.data().followingCount ?? 0) - 1)

    if (followerSnap.exists()) tx.delete(followerRef)
    if (followingSnap.exists()) tx.delete(followingRef)

    tx.update(targetRef, { followersCount: targetCount })
    tx.update(currentRef, { followingCount: currentCount })
  })
  followStateCache.set(followStateKey(currentUid, targetUid), false)
}

export async function updateOwnProfile(
  db: Firestore,
  uid: string,
  patch: { name: string; bio: string; profilePic: string },
) {
  await updateDoc(doc(db, "users", uid), {
    name: patch.name,
    bio: patch.bio,
    profilePic: patch.profilePic,
  })
}

export async function getUserByUid(db: Firestore, uid: string) {
  const snap = await getDoc(doc(db, "users", uid))
  if (!snap.exists()) return null
  return snap.data() as DocumentData as UserProfileDoc
}

