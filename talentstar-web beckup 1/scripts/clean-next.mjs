/**
 * Remove `.next` to fix corrupted dev cache, stale locks, ENOENT manifest errors,
 * or rare Tailwind/PostCSS output corruption (invalid generated CSS).
 * Usage: npm run clean
 */
import fs from "node:fs"
import path from "node:path"

const target = path.join(process.cwd(), ".next")
try {
  fs.rmSync(target, { recursive: true, force: true })
  console.log("Removed .next — run npm run dev to rebuild.")
} catch (e) {
  console.error(e)
  process.exit(1)
}
