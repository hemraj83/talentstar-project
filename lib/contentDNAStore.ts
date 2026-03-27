import path from "path"
import type { VideoDNA } from "@/lib/contentDNA"
import { compareDNA } from "@/lib/contentDNA"
import { safeRead, safeWrite } from "@/lib/safeJson"

const DNA_JSON = path.join(process.cwd(), "data", "content-dna.json")

export type ContentDNARecord = {
  videoId: string
  creatorId: string
  title: string
  createdAt: string
  dna: VideoDNA
}

export type SuspiciousUploadRecord = {
  id: string
  createdAt: string
  creatorId: string
  incomingTitle: string
  matchedVideoId: string
  matchedCreatorId: string
  reason: "modified_duplicate" | "stolen_pattern"
}

type Store = {
  version: 1
  records: ContentDNARecord[]
  suspicious: SuspiciousUploadRecord[]
}

const EMPTY: Store = { version: 1, records: [], suspicious: [] }

async function load(): Promise<Store> {
  const parsed = await safeRead<Store>(DNA_JSON, EMPTY)
  if (parsed?.version !== 1 || !Array.isArray(parsed.records) || !Array.isArray(parsed.suspicious)) {
    return EMPTY
  }
  return parsed
}

async function save(store: Store): Promise<void> {
  await safeWrite(DNA_JSON, store)
}

export type AnalyzeUploadResult = {
  blocked: boolean
  reason?: "duplicate_repost" | "modified_repost"
  suspicious: boolean
  suspiciousReason?: "modified_duplicate" | "stolen_pattern"
  matchedVideoId?: string
  matchedCreatorId?: string
}

export async function analyzeIncomingUploadDNA(input: {
  creatorId: string
  title: string
  dna: VideoDNA
}): Promise<AnalyzeUploadResult> {
  const store = await load()
  for (const row of store.records) {
    const cmp = compareDNA(input.dna, row.dna, {
      incomingTitle: input.title,
      existingTitle: row.title,
      sameCreator: row.creatorId === input.creatorId,
    })
    if (cmp.exactDuplicate) {
      return {
        blocked: true,
        reason: "duplicate_repost",
        suspicious: row.creatorId !== input.creatorId,
        suspiciousReason: row.creatorId !== input.creatorId ? "stolen_pattern" : undefined,
        matchedVideoId: row.videoId,
        matchedCreatorId: row.creatorId,
      }
    }
    if (cmp.modifiedDuplicate) {
      return {
        blocked: true,
        reason: "modified_repost",
        suspicious: true,
        suspiciousReason: "modified_duplicate",
        matchedVideoId: row.videoId,
        matchedCreatorId: row.creatorId,
      }
    }
    if (cmp.stolenPattern) {
      return {
        blocked: false,
        suspicious: true,
        suspiciousReason: "stolen_pattern",
        matchedVideoId: row.videoId,
        matchedCreatorId: row.creatorId,
      }
    }
  }
  return { blocked: false, suspicious: false }
}

export async function saveUploadDNA(input: {
  videoId: string
  creatorId: string
  title: string
  dna: VideoDNA
}): Promise<void> {
  const store = await load()
  store.records.unshift({
    videoId: input.videoId,
    creatorId: input.creatorId,
    title: input.title,
    dna: input.dna,
    createdAt: new Date().toISOString(),
  })
  if (store.records.length > 4000) store.records.length = 4000
  await save(store)
}

export async function recordSuspiciousUpload(input: {
  creatorId: string
  incomingTitle: string
  matchedVideoId: string
  matchedCreatorId: string
  reason: "modified_duplicate" | "stolen_pattern"
}): Promise<void> {
  const store = await load()
  store.suspicious.unshift({
    id: `sus_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
    ...input,
  })
  if (store.suspicious.length > 1000) store.suspicious.length = 1000
  await save(store)
}
