import path from "path"
import { promises as fs } from "fs"

const DATA_DIR = path.join(process.cwd(), "data")
const QUEUE_JSON = path.join(DATA_DIR, "ai-processing-queue.json")

export type AiStudioJobType =
  | "video_generation"
  | "voice_clone"
  | "avatar_performance"
  | "comedy_generator"
  | "live_battle"
  | "auto_performance"

export type AiStudioJob = {
  id: string
  type: AiStudioJobType
  creatorId: string
  payload: Record<string, unknown>
  status: "queued" | "processing" | "done" | "error"
  createdAtISO: string
}

async function readQueue(): Promise<AiStudioJob[]> {
  try {
    const raw = await fs.readFile(QUEUE_JSON, "utf-8")
    const data = JSON.parse(raw) as AiStudioJob[]
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

async function writeQueue(list: AiStudioJob[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(QUEUE_JSON, JSON.stringify(list, null, 2), "utf-8")
}

export async function enqueueAiStudioJob(
  job: Omit<AiStudioJob, "id" | "status" | "createdAtISO"> & { id?: string },
): Promise<AiStudioJob> {
  const list = await readQueue()
  const id =
    job.id ?? `ai-job-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const full: AiStudioJob = {
    id,
    type: job.type,
    creatorId: job.creatorId,
    payload: job.payload,
    status: "queued",
    createdAtISO: new Date().toISOString(),
  }
  list.push(full)
  await writeQueue(list)
  return full
}
