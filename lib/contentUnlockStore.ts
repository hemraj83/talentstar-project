/**
 * Content unlock records – which user has unlocked which video.
 */

import path from "path"
import { safeRead, safeWrite } from "@/lib/safeJson"

const UNLOCKS_JSON = path.join(process.cwd(), "data", "content-unlocks.json")

type UnlockFile = {
  version: 1
  unlocks: Record<string, Record<string, true>>
}

const DEFAULT_FILE: UnlockFile = { version: 1, unlocks: {} }

async function load(): Promise<UnlockFile> {
  const parsed = await safeRead<UnlockFile>(UNLOCKS_JSON, DEFAULT_FILE)
  return parsed?.version === 1 && typeof parsed.unlocks === "object" ? parsed : DEFAULT_FILE
}

async function save(file: UnlockFile): Promise<void> {
  await safeWrite(UNLOCKS_JSON, file)
}

export async function hasUserUnlockedVideo(userId: string, videoId: string): Promise<boolean> {
  const file = await load()
  return Boolean(file.unlocks[userId]?.[videoId])
}

export async function setUserUnlockedVideo(userId: string, videoId: string): Promise<void> {
  const file = await load()
  if (!file.unlocks[userId]) file.unlocks[userId] = {}
  file.unlocks[userId][videoId] = true
  await save(file)
}
