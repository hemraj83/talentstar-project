/**
 * In-memory file locking to prevent concurrent JSON write conflicts.
 * Only ONE write per file at a time. Callers are queued.
 */

import { promises as fs } from "fs"
import path from "path"

const fileLocks = new Map<string, Promise<void>>()
const LOCK_STALE_MS = 30_000
const LOCK_RETRY_MS = 25

/**
 * Acquire exclusive lock for a file path.
 * Waits if another write is in progress (queued).
 * Returns a release function - call it when done.
 */
export async function acquireFileLock(filePath: string): Promise<() => void> {
  const prev = fileLocks.get(filePath) ?? Promise.resolve()
  let release!: () => void
  const next = new Promise<void>((resolve) => {
    release = () => resolve()
  })
  fileLocks.set(filePath, prev.then(() => next))
  await prev
  return release
}

/**
 * Run a function with exclusive lock on the file path.
 * Ensures only one write per file at a time.
 */
export async function withFileLock<T>(
  filePath: string,
  fn: () => Promise<T>,
): Promise<T> {
  const release = await acquireFileLock(filePath)
  try {
    return await withFileSystemLock(filePath, fn)
  } finally {
    release()
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

async function acquireOsLock(lockPath: string): Promise<() => Promise<void>> {
  while (true) {
    try {
      const handle = await fs.open(lockPath, "wx")
      return async () => {
        try {
          await handle.close()
        } finally {
          await fs.unlink(lockPath).catch(() => {})
        }
      }
    } catch (error) {
      const e = error as NodeJS.ErrnoException
      if (e?.code !== "EEXIST") throw error
      try {
        const stat = await fs.stat(lockPath)
        if (Date.now() - stat.mtimeMs > LOCK_STALE_MS) {
          await fs.unlink(lockPath).catch(() => {})
          continue
        }
      } catch {
        // Lock likely removed by owner; retry.
      }
      await sleep(LOCK_RETRY_MS)
    }
  }
}

async function withFileSystemLock<T>(filePath: string, fn: () => Promise<T>): Promise<T> {
  const dir = path.dirname(filePath)
  await fs.mkdir(dir, { recursive: true })
  const lockPath = `${filePath}.lock`
  const release = await acquireOsLock(lockPath)
  try {
    return await fn()
  } finally {
    await release()
  }
}
