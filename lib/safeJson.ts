/**
 * Safe JSON read/write — no silent wipe of corrupt files.
 */

import { promises as fs } from "fs"
import path from "path"
import { withFileLock } from "@/lib/fileLock"
import { logError } from "@/lib/logger"

function isEnoent(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: string }).code === "ENOENT"
  )
}

async function moveCorruptAside(filePath: string): Promise<void> {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const backupPath = `${filePath}.corrupt.${stamp}.bak`
  try {
    await fs.rename(filePath, backupPath)
    logError(new Error("Corrupt JSON quarantined"), {
      category: "json",
      filePath,
      backupPath,
    })
  } catch (e) {
    logError(e, { category: "json", filePath, message: "Failed to quarantine corrupt file" })
  }
}

/**
 * Read JSON file.
 * - Missing file → return default (optionally caller may write later)
 * - Invalid JSON → **quarantine** file to `.corrupt.*.bak`, then return default **without** destroying backup
 * - Does **not** auto-overwrite corrupt path in place (backup is renamed away; you may recreate empty file explicitly)
 */
export async function safeRead<T>(filePath: string, defaultVal: T): Promise<T> {
  const result = await safeReadWithStatus(filePath, defaultVal)
  return result.data
}

export type SafeReadStatus = "ok" | "missing" | "parse_error" | "read_error"

export async function safeReadWithStatus<T>(
  filePath: string,
  defaultVal: T,
): Promise<{ data: T; status: SafeReadStatus }> {
  try {
    const raw = await fs.readFile(filePath, "utf-8")
    try {
      return { data: JSON.parse(raw) as T, status: "ok" }
    } catch (parseErr) {
      logError(parseErr, { category: "json", filePath, message: "JSON parse failed" })
      await moveCorruptAside(filePath)
      return { data: defaultVal, status: "parse_error" }
    }
  } catch (e) {
    if (isEnoent(e)) {
      return { data: defaultVal, status: "missing" }
    }
    logError(e, { category: "json", filePath })
    return { data: defaultVal, status: "read_error" }
  }
}

/**
 * Atomic write with file lock + temp rename.
 */
export async function safeWrite(filePath: string, data: unknown): Promise<void> {
  await withFileLock(filePath, async () => {
    const dir = path.dirname(filePath)
    await fs.mkdir(dir, { recursive: true })

    // Fixed temp file name (e.g. wallets.json.tmp). Atomic rename provides crash-safety.
    const tmpPath = `${filePath}.tmp`
    const content = JSON.stringify(data, null, 2)

    try {
      await createWriteBackup(filePath)
      await fs.writeFile(tmpPath, content, "utf-8")
      await fs.rename(tmpPath, filePath)
    } catch (e) {
      logError(e, { category: "json", filePath })
      try {
        await fs.unlink(tmpPath).catch(() => {})
      } catch {
        /* ignore */
      }
      throw e
    }
  })
}

/** Cap timestamped copies per JSON file to avoid unbounded disk growth under load. */
const MAX_TIMESTAMPED_JSON_BACKUPS = 5

async function pruneExcessTimestampedBackups(filePath: string): Promise<void> {
  const dir = path.dirname(filePath)
  const base = path.basename(filePath)
  const prefix = `${base}.bak.`
  try {
    const files = await fs.readdir(dir)
    const dated = files.filter((f) => f.startsWith(prefix)).sort()
    const toRemove = dated.slice(0, Math.max(0, dated.length - MAX_TIMESTAMPED_JSON_BACKUPS))
    await Promise.all(toRemove.map((f) => fs.unlink(path.join(dir, f)).catch(() => {})))
  } catch {
    /* ignore */
  }
}

async function createWriteBackup(filePath: string): Promise<void> {
  try {
    const stat = await fs.stat(filePath).catch(() => null)
    if (!stat?.isFile()) return
    const stamp = new Date().toISOString().replace(/[:.]/g, "-")
    const stableBackupPath = `${filePath}.bak`
    const timestampedBackupPath = `${filePath}.bak.${stamp}`
    // Stable backup path required for corruption recovery.
    await fs.copyFile(filePath, stableBackupPath).catch(() => {})
    // Timestamped backup for debugging; pruned to MAX_TIMESTAMPED_JSON_BACKUPS per file.
    await fs.copyFile(filePath, timestampedBackupPath).catch(() => {})
    await pruneExcessTimestampedBackups(filePath)
  } catch (e) {
    logError(e, { category: "json", filePath, message: "Failed to create pre-write backup" })
  }
}
